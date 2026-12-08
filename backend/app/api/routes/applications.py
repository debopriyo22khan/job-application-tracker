import uuid
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import ColumnElement
from sqlmodel import Session, col, func, or_, select

from app import crud
from app.api.deps import CurrentUser, SessionDep
from app.models import (
    ApplicationStats,
    ApplicationStatus,
    JobApplication,
    JobApplicationCreate,
    JobApplicationPublic,
    JobApplicationsPublic,
    JobApplicationUpdate,
    Message,
    get_datetime_utc,
)

router = APIRouter(prefix="/applications", tags=["applications"])

SortField = Literal["created_at", "updated_at", "applied_on", "company"]
SortOrder = Literal["asc", "desc"]


def get_owned_application(
    session: Session, current_user: CurrentUser, id: uuid.UUID
) -> JobApplication:
    """Return the application if it belongs to the current user.

    Applications are private: another user's application gives the same 404 as
    one that does not exist, so ids cannot be probed.
    """
    application = session.get(JobApplication, id)
    if not application or application.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Application not found")
    return application


@router.get("/", response_model=JobApplicationsPublic)
def read_applications(
    session: SessionDep,
    current_user: CurrentUser,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=100),
    status: ApplicationStatus | None = None,
    search: str | None = Query(
        default=None, max_length=100, description="Match company or position"
    ),
    sort: SortField = "created_at",
    order: SortOrder = "desc",
) -> Any:
    """
    List the current user's applications, with optional status filter,
    search, sorting and pagination.
    """
    filters: list[ColumnElement[bool]] = [
        col(JobApplication.owner_id) == current_user.id
    ]
    if status is not None:
        filters.append(col(JobApplication.status) == status)
    if search and search.strip():
        term = search.strip()
        filters.append(
            or_(
                col(JobApplication.company).icontains(term, autoescape=True),
                col(JobApplication.position).icontains(term, autoescape=True),
            )
        )

    count = session.exec(
        select(func.count()).select_from(JobApplication).where(*filters)
    ).one()

    sort_column = col(getattr(JobApplication, sort))
    ordering = sort_column.asc() if order == "asc" else sort_column.desc()
    statement = (
        select(JobApplication)
        .where(*filters)
        .order_by(ordering.nulls_last(), col(JobApplication.id))
        .offset(skip)
        .limit(limit)
    )
    applications = session.exec(statement).all()
    return JobApplicationsPublic(
        data=[JobApplicationPublic.model_validate(a) for a in applications],
        count=count,
    )


@router.get("/stats", response_model=ApplicationStats)
def read_application_stats(session: SessionDep, current_user: CurrentUser) -> Any:
    """
    Number of the current user's applications in each status.
    """
    rows = session.exec(
        select(JobApplication.status, func.count())
        .where(JobApplication.owner_id == current_user.id)
        .group_by(JobApplication.status)
    ).all()
    by_status = dict.fromkeys(ApplicationStatus, 0)
    for row_status, row_count in rows:
        by_status[ApplicationStatus(row_status)] = row_count
    return ApplicationStats(total=sum(by_status.values()), by_status=by_status)


@router.get("/{id}", response_model=JobApplicationPublic)
def read_application(
    session: SessionDep, current_user: CurrentUser, id: uuid.UUID
) -> Any:
    """
    Get one application by ID.
    """
    return get_owned_application(session, current_user, id)


@router.post(
    "/", response_model=JobApplicationPublic, status_code=status.HTTP_201_CREATED
)
def create_application(
    *,
    session: SessionDep,
    current_user: CurrentUser,
    application_in: JobApplicationCreate,
) -> Any:
    """
    Create a new application.
    """
    return crud.create_job_application(
        session=session, application_in=application_in, owner_id=current_user.id
    )


@router.patch("/{id}", response_model=JobApplicationPublic)
def update_application(
    *,
    session: SessionDep,
    current_user: CurrentUser,
    id: uuid.UUID,
    application_in: JobApplicationUpdate,
) -> Any:
    """
    Update an application. Only the fields sent are changed.
    """
    application = get_owned_application(session, current_user, id)
    update_data = application_in.model_dump(exclude_unset=True)
    for required in ("company", "position", "status"):
        if required in update_data and update_data[required] is None:
            raise HTTPException(status_code=422, detail=f"{required} cannot be null")
    application.sqlmodel_update(update_data, update={"updated_at": get_datetime_utc()})
    session.add(application)
    session.commit()
    session.refresh(application)
    return application


@router.delete("/{id}")
def delete_application(
    session: SessionDep, current_user: CurrentUser, id: uuid.UUID
) -> Message:
    """
    Delete an application.
    """
    application = get_owned_application(session, current_user, id)
    session.delete(application)
    session.commit()
    return Message(message="Application deleted successfully")
