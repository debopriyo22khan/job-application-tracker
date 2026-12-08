import uuid

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

from app.core.config import settings
from app.models import ApplicationStatus, JobApplication
from tests.utils.application import create_random_application, new_user_headers

URL = f"{settings.API_V1_STR}/applications/"


# ---------------------------------------------------------------- create


def test_create_application(client: TestClient, db: Session) -> None:
    user_id, headers = new_user_headers(client, db)
    data = {
        "company": "Accenture",
        "position": "Associate Software Engineer",
        "status": "interview",
        "location": "Bengaluru",
        "job_url": "https://www.accenture.com/in-en/careers/jobdetails?id=1",
        "salary_range": "4.5 - 6.5 LPA",
        "applied_on": "2026-11-20",
        "notes": "Cleared the assessment",
    }
    response = client.post(URL, headers=headers, json=data)
    assert response.status_code == 201
    content = response.json()
    for key, value in data.items():
        assert content[key] == value
    assert content["owner_id"] == str(user_id)
    assert content["id"]
    assert content["created_at"] and content["updated_at"]


def test_create_application_defaults(client: TestClient, db: Session) -> None:
    _, headers = new_user_headers(client, db)
    response = client.post(
        URL, headers=headers, json={"company": "Infosys", "position": "SDE"}
    )
    assert response.status_code == 201
    content = response.json()
    assert content["status"] == "applied"
    assert content["location"] is None
    assert content["applied_on"] is None


def test_blank_optional_fields_become_null(client: TestClient, db: Session) -> None:
    _, headers = new_user_headers(client, db)
    response = client.post(
        URL,
        headers=headers,
        json={"company": "TCS", "position": "Dev", "location": "  ", "job_url": ""},
    )
    assert response.status_code == 201
    assert response.json()["location"] is None
    assert response.json()["job_url"] is None


@pytest.mark.parametrize(
    "payload",
    [
        {"position": "SDE"},  # company missing
        {"company": "", "position": "SDE"},  # company empty
        {"company": "Wipro"},  # position missing
        {"company": "Wipro", "position": "SDE", "status": "hired"},  # bad status
        {"company": "Wipro", "position": "SDE", "job_url": "ftp://x.com"},
        {"company": "Wipro", "position": "SDE", "applied_on": "not-a-date"},
        {"company": "W" * 256, "position": "SDE"},  # too long
    ],
)
def test_create_application_validation(
    client: TestClient, db: Session, payload: dict[str, str]
) -> None:
    _, headers = new_user_headers(client, db)
    response = client.post(URL, headers=headers, json=payload)
    assert response.status_code == 422


def test_create_application_requires_auth(client: TestClient) -> None:
    response = client.post(URL, json={"company": "X", "position": "Y"})
    assert response.status_code == 401


# ---------------------------------------------------------------- read


def test_read_application(client: TestClient, db: Session) -> None:
    user_id, headers = new_user_headers(client, db)
    application = create_random_application(db, owner_id=user_id)
    response = client.get(f"{URL}{application.id}", headers=headers)
    assert response.status_code == 200
    content = response.json()
    assert content["id"] == str(application.id)
    assert content["company"] == application.company


def test_read_application_not_found(client: TestClient, db: Session) -> None:
    _, headers = new_user_headers(client, db)
    response = client.get(f"{URL}{uuid.uuid4()}", headers=headers)
    assert response.status_code == 404
    assert response.json()["detail"] == "Application not found"


def test_cannot_read_other_users_application(client: TestClient, db: Session) -> None:
    other = create_random_application(db)  # owned by another user
    _, headers = new_user_headers(client, db)
    response = client.get(f"{URL}{other.id}", headers=headers)
    assert response.status_code == 404  # same answer as a missing id


def test_superuser_cannot_read_other_users_application(
    client: TestClient, superuser_token_headers: dict[str, str], db: Session
) -> None:
    other = create_random_application(db)
    response = client.get(f"{URL}{other.id}", headers=superuser_token_headers)
    assert response.status_code == 404


# ---------------------------------------------------------------- list


def test_list_only_own_applications(client: TestClient, db: Session) -> None:
    user_id, headers = new_user_headers(client, db)
    create_random_application(db, owner_id=user_id)
    create_random_application(db, owner_id=user_id)
    create_random_application(db)  # someone else's
    response = client.get(URL, headers=headers)
    assert response.status_code == 200
    content = response.json()
    assert content["count"] == 2
    assert len(content["data"]) == 2
    assert all(a["owner_id"] == str(user_id) for a in content["data"])


def test_list_filter_by_status(client: TestClient, db: Session) -> None:
    user_id, headers = new_user_headers(client, db)
    create_random_application(db, owner_id=user_id, status=ApplicationStatus.OFFER)
    create_random_application(db, owner_id=user_id, status=ApplicationStatus.APPLIED)
    create_random_application(db, owner_id=user_id, status=ApplicationStatus.OFFER)
    response = client.get(URL, headers=headers, params={"status": "offer"})
    content = response.json()
    assert content["count"] == 2
    assert {a["status"] for a in content["data"]} == {"offer"}


def test_list_search_company_and_position(client: TestClient, db: Session) -> None:
    user_id, headers = new_user_headers(client, db)
    create_random_application(db, owner_id=user_id, company="Accenture")
    create_random_application(db, owner_id=user_id, position="Backend Developer")
    create_random_application(db, owner_id=user_id, company="Zoho", position="QA")

    r = client.get(URL, headers=headers, params={"search": "accent"})
    assert [a["company"] for a in r.json()["data"]] == ["Accenture"]

    r = client.get(URL, headers=headers, params={"search": "BACKEND"})
    assert [a["position"] for a in r.json()["data"]] == ["Backend Developer"]


def test_search_treats_wildcards_literally(client: TestClient, db: Session) -> None:
    user_id, headers = new_user_headers(client, db)
    create_random_application(db, owner_id=user_id, company="Acme")
    r = client.get(URL, headers=headers, params={"search": "%"})
    assert r.json()["count"] == 0


def test_list_pagination(client: TestClient, db: Session) -> None:
    user_id, headers = new_user_headers(client, db)
    for _ in range(5):
        create_random_application(db, owner_id=user_id)
    first = client.get(URL, headers=headers, params={"skip": 0, "limit": 2}).json()
    second = client.get(URL, headers=headers, params={"skip": 2, "limit": 2}).json()
    assert first["count"] == second["count"] == 5
    assert len(first["data"]) == len(second["data"]) == 2
    assert {a["id"] for a in first["data"]}.isdisjoint(
        {a["id"] for a in second["data"]}
    )


def test_list_sort_by_company(client: TestClient, db: Session) -> None:
    user_id, headers = new_user_headers(client, db)
    for name in ["Wipro", "Accenture", "Microsoft"]:
        create_random_application(db, owner_id=user_id, company=name)
    r = client.get(URL, headers=headers, params={"sort": "company", "order": "asc"})
    assert [a["company"] for a in r.json()["data"]] == [
        "Accenture",
        "Microsoft",
        "Wipro",
    ]


@pytest.mark.parametrize(
    "params",
    [
        {"limit": 0},
        {"limit": 101},
        {"skip": -1},
        {"status": "hired"},
        {"sort": "salary"},
        {"order": "up"},
    ],
)
def test_list_rejects_bad_query(
    client: TestClient, db: Session, params: dict[str, str | int]
) -> None:
    _, headers = new_user_headers(client, db)
    assert client.get(URL, headers=headers, params=params).status_code == 422


# ---------------------------------------------------------------- stats


def test_stats(client: TestClient, db: Session) -> None:
    user_id, headers = new_user_headers(client, db)
    for s in [
        ApplicationStatus.APPLIED,
        ApplicationStatus.APPLIED,
        ApplicationStatus.INTERVIEW,
        ApplicationStatus.REJECTED,
    ]:
        create_random_application(db, owner_id=user_id, status=s)
    create_random_application(db, status=ApplicationStatus.OFFER)  # someone else's

    response = client.get(f"{URL}stats", headers=headers)
    assert response.status_code == 200
    content = response.json()
    assert content["total"] == 4
    assert content["by_status"] == {
        "wishlist": 0,
        "applied": 2,
        "interview": 1,
        "offer": 0,
        "rejected": 1,
        "withdrawn": 0,
    }


def test_stats_empty(client: TestClient, db: Session) -> None:
    _, headers = new_user_headers(client, db)
    content = client.get(f"{URL}stats", headers=headers).json()
    assert content["total"] == 0
    assert set(content["by_status"].values()) == {0}


# ---------------------------------------------------------------- update


def test_partial_update_changes_only_sent_fields(
    client: TestClient, db: Session
) -> None:
    user_id, headers = new_user_headers(client, db)
    application = create_random_application(db, owner_id=user_id)
    before = client.get(f"{URL}{application.id}", headers=headers).json()

    response = client.patch(
        f"{URL}{application.id}", headers=headers, json={"status": "interview"}
    )
    assert response.status_code == 200
    after = response.json()
    assert after["status"] == "interview"
    assert after["company"] == before["company"]
    assert after["position"] == before["position"]
    assert after["updated_at"] > before["updated_at"]


def test_update_can_clear_optional_field(client: TestClient, db: Session) -> None:
    user_id, headers = new_user_headers(client, db)
    application = create_random_application(db, owner_id=user_id)
    client.patch(f"{URL}{application.id}", headers=headers, json={"notes": "Call HR"})
    r = client.patch(f"{URL}{application.id}", headers=headers, json={"notes": None})
    assert r.status_code == 200
    assert r.json()["notes"] is None


def test_update_cannot_null_required_field(client: TestClient, db: Session) -> None:
    user_id, headers = new_user_headers(client, db)
    application = create_random_application(db, owner_id=user_id)
    r = client.patch(f"{URL}{application.id}", headers=headers, json={"company": None})
    assert r.status_code == 422


def test_update_validation(client: TestClient, db: Session) -> None:
    user_id, headers = new_user_headers(client, db)
    application = create_random_application(db, owner_id=user_id)
    r = client.patch(
        f"{URL}{application.id}", headers=headers, json={"job_url": "not a url"}
    )
    assert r.status_code == 422


def test_cannot_update_other_users_application(client: TestClient, db: Session) -> None:
    other = create_random_application(db)
    _, headers = new_user_headers(client, db)
    r = client.patch(f"{URL}{other.id}", headers=headers, json={"status": "offer"})
    assert r.status_code == 404
    db.refresh(other)
    assert other.status == ApplicationStatus.APPLIED


# ---------------------------------------------------------------- delete


def test_delete_application(client: TestClient, db: Session) -> None:
    user_id, headers = new_user_headers(client, db)
    application = create_random_application(db, owner_id=user_id)
    response = client.delete(f"{URL}{application.id}", headers=headers)
    assert response.status_code == 200
    assert response.json()["message"] == "Application deleted successfully"
    assert client.get(f"{URL}{application.id}", headers=headers).status_code == 404


def test_cannot_delete_other_users_application(client: TestClient, db: Session) -> None:
    other = create_random_application(db)
    _, headers = new_user_headers(client, db)
    assert client.delete(f"{URL}{other.id}", headers=headers).status_code == 404
    db.expire_all()
    assert db.get(JobApplication, other.id) is not None


def test_delete_missing_application(client: TestClient, db: Session) -> None:
    _, headers = new_user_headers(client, db)
    assert client.delete(f"{URL}{uuid.uuid4()}", headers=headers).status_code == 404


def test_deleting_user_deletes_their_applications(
    client: TestClient, superuser_token_headers: dict[str, str], db: Session
) -> None:
    user_id, _ = new_user_headers(client, db)
    application_id = create_random_application(db, owner_id=user_id).id
    r = client.delete(
        f"{settings.API_V1_STR}/users/{user_id}", headers=superuser_token_headers
    )
    assert r.status_code == 200
    db.expire_all()
    assert db.get(JobApplication, application_id) is None
