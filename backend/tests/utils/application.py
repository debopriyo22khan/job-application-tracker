import uuid

from fastapi.testclient import TestClient
from sqlmodel import Session

from app import crud
from app.models import (
    ApplicationStatus,
    JobApplication,
    JobApplicationCreate,
    UserCreate,
)
from tests.utils.user import create_random_user, user_authentication_headers
from tests.utils.utils import random_email, random_lower_string


def create_random_application(
    db: Session,
    *,
    owner_id: uuid.UUID | None = None,
    company: str | None = None,
    position: str | None = None,
    status: ApplicationStatus = ApplicationStatus.APPLIED,
) -> JobApplication:
    if owner_id is None:
        owner_id = create_random_user(db).id
    application_in = JobApplicationCreate(
        company=company or f"Company {random_lower_string()[:8]}",
        position=position or f"Engineer {random_lower_string()[:8]}",
        status=status,
    )
    return crud.create_job_application(
        session=db, application_in=application_in, owner_id=owner_id
    )


def new_user_headers(
    client: TestClient, db: Session
) -> tuple[uuid.UUID, dict[str, str]]:
    """Create a fresh user (so tests do not see each other's data) and log in."""
    email = random_email()
    password = random_lower_string()
    user = crud.create_user(
        session=db,
        user_create=UserCreate(email=email, password=password),
    )
    return user.id, user_authentication_headers(
        client=client, email=email, password=password
    )
