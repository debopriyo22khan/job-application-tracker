import re
import uuid
from datetime import UTC, date, datetime
from enum import StrEnum

from pydantic import EmailStr, field_validator
from sqlalchemy import String
from sqlmodel import Field, Relationship, SQLModel


def get_datetime_utc() -> datetime:
    return datetime.now(UTC)


# Shared properties
class UserBase(SQLModel):
    email: EmailStr = Field(unique=True, index=True, max_length=255)
    is_active: bool = True
    is_superuser: bool = False
    full_name: str | None = Field(default=None, max_length=255)


# Properties to receive via API on creation
class UserCreate(UserBase):
    password: str = Field(min_length=8, max_length=128)


class UserRegister(SQLModel):
    email: EmailStr = Field(max_length=255)
    password: str = Field(min_length=8, max_length=128)
    full_name: str | None = Field(default=None, max_length=255)


# Properties to receive via API on update, all are optional
class UserUpdate(SQLModel):
    email: EmailStr | None = Field(default=None, max_length=255)
    is_active: bool | None = None
    is_superuser: bool | None = None
    full_name: str | None = Field(default=None, max_length=255)
    password: str | None = Field(default=None, min_length=8, max_length=128)


class UserUpdateMe(SQLModel):
    full_name: str | None = Field(default=None, max_length=255)
    email: EmailStr | None = Field(default=None, max_length=255)


class UpdatePassword(SQLModel):
    current_password: str = Field(min_length=8, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


# Database model, database table inferred from class name
class User(UserBase, table=True):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    hashed_password: str
    created_at: datetime | None = Field(default_factory=get_datetime_utc)
    job_applications: list[JobApplication] = Relationship(
        back_populates="owner", cascade_delete=True
    )


# Properties to return via API, id is always required
class UserPublic(UserBase):
    id: uuid.UUID
    created_at: datetime | None = None


class UsersPublic(SQLModel):
    data: list[UserPublic]
    count: int


class ApplicationStatus(StrEnum):
    """Where a job application currently stands in the hiring pipeline."""

    WISHLIST = "wishlist"
    APPLIED = "applied"
    INTERVIEW = "interview"
    OFFER = "offer"
    REJECTED = "rejected"
    WITHDRAWN = "withdrawn"


_URL_RE = re.compile(r"^https?://\S+$")
_OPTIONAL_TEXT_FIELDS = ("location", "job_url", "salary_range", "notes")


class _JobApplicationValidators(SQLModel):
    """Validation shared by the create and update schemas."""

    @field_validator(*_OPTIONAL_TEXT_FIELDS, mode="before", check_fields=False)
    @classmethod
    def empty_string_to_none(cls, value: object) -> object:
        if isinstance(value, str) and not value.strip():
            return None
        return value.strip() if isinstance(value, str) else value

    @field_validator("job_url", check_fields=False)
    @classmethod
    def check_url(cls, value: str | None) -> str | None:
        if value is not None and not _URL_RE.match(value):
            raise ValueError("Job URL must start with http:// or https://")
        return value


# Shared properties
class JobApplicationBase(_JobApplicationValidators):
    company: str = Field(min_length=1, max_length=255)
    position: str = Field(min_length=1, max_length=255)
    status: ApplicationStatus = Field(
        default=ApplicationStatus.APPLIED, sa_type=String(20), index=True
    )
    location: str | None = Field(default=None, max_length=255)
    job_url: str | None = Field(default=None, max_length=2048)
    salary_range: str | None = Field(default=None, max_length=100)
    applied_on: date | None = None
    notes: str | None = Field(default=None, max_length=5000)


# Properties to receive on creation
class JobApplicationCreate(JobApplicationBase):
    pass


# Properties to receive on update, all optional (partial update)
class JobApplicationUpdate(_JobApplicationValidators):
    company: str | None = Field(default=None, min_length=1, max_length=255)
    position: str | None = Field(default=None, min_length=1, max_length=255)
    status: ApplicationStatus | None = None
    location: str | None = Field(default=None, max_length=255)
    job_url: str | None = Field(default=None, max_length=2048)
    salary_range: str | None = Field(default=None, max_length=100)
    applied_on: date | None = None
    notes: str | None = Field(default=None, max_length=5000)


# Database model, table name inferred from the class name: "jobapplication"
class JobApplication(JobApplicationBase, table=True):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    created_at: datetime | None = Field(default_factory=get_datetime_utc)
    updated_at: datetime | None = Field(default_factory=get_datetime_utc)
    owner_id: uuid.UUID = Field(
        foreign_key="user.id", nullable=False, ondelete="CASCADE", index=True
    )
    owner: User | None = Relationship(back_populates="job_applications")


# Properties to return via API
class JobApplicationPublic(JobApplicationBase):
    id: uuid.UUID
    owner_id: uuid.UUID
    created_at: datetime | None = None
    updated_at: datetime | None = None


class JobApplicationsPublic(SQLModel):
    data: list[JobApplicationPublic]
    count: int


class ApplicationStats(SQLModel):
    """Number of applications per status for the dashboard."""

    total: int
    by_status: dict[ApplicationStatus, int]


# Generic message
class Message(SQLModel):
    message: str


# JSON payload containing access token
class Token(SQLModel):
    access_token: str
    token_type: str = "bearer"


# Contents of JWT token
class TokenPayload(SQLModel):
    sub: str | None = None


class NewPassword(SQLModel):
    token: str
    new_password: str = Field(min_length=8, max_length=128)
