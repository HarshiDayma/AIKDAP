from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, or_, func
from typing import Optional
from app.db.database import get_db
from app.models.project import Project, ProjectStatus
from app.models.user import User
from app.schemas.project import (
    ProjectCreate,
    ProjectUpdate,
    Project,
    PaginatedResponse,
)
from app.api.auth import get_current_active_user

router = APIRouter()


@router.post('/projects', response_model=Project, status_code=status.HTTP_201_CREATED)
async def create_project(
    project_data: ProjectCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    db_project = Project(
        user_id=current_user.id,
        **project_data.model_dump()
    )
    db.add(db_project)
    await db.commit()
    await db.refresh(db_project)
    return db_project


@router.get('/projects', response_model=PaginatedResponse)
async def get_projects(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    search: Optional[str] = None,
    status: Optional[ProjectStatus] = None,
    domain: Optional[str] = None,
    is_archived: Optional[bool] = None,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    # Build query
    query = select(Project).where(Project.user_id == current_user.id)
    
    # Apply filters
    if search:
        search_pattern = f"%{search}%"
        query = query.where(
            or_(
                Project.title.ilike(search_pattern),
                Project.description.ilike(search_pattern),
                Project.domain.ilike(search_pattern)
            )
        )
    
    if status:
        query = query.where(Project.status == status)
    
    if domain:
        query = query.where(Project.domain.ilike(f"%{domain}%"))
    
    if is_archived is not None:
        query = query.where(Project.is_archived == is_archived)
    
    # Get total count
    count_query = select(func.count()).select_from(query.subquery())
    total_result = await db.execute(count_query)
    total = total_result.scalar()
    
    # Apply pagination
    offset = (page - 1) * page_size
    query = query.order_by(Project.created_at.desc()).offset(offset).limit(page_size)
    
    result = await db.execute(query)
    projects = result.scalars().all()
    
    total_pages = (total + page_size - 1) // page_size if total > 0 else 0
    
    return PaginatedResponse(
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        items=projects
    )


@router.get('/projects/{project_id}', response_model=Project)
async def get_project(
    project_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Project).where(
            and_(
                Project.id == project_id,
                Project.user_id == current_user.id
            )
        )
    )
    project = result.scalar_one_or_none()
    
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail='Project not found'
        )
    
    return project


@router.put('/projects/{project_id}', response_model=Project)
async def update_project(
    project_id: int,
    project_data: ProjectUpdate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Project).where(
            and_(
                Project.id == project_id,
                Project.user_id == current_user.id
            )
        )
    )
    project = result.scalar_one_or_none()
    
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail='Project not found'
        )
    
    for field, value in project_data.model_dump(exclude_unset=True).items():
        setattr(project, field, value)
    
    await db.commit()
    await db.refresh(project)
    
    return project


@router.delete('/projects/{project_id}', status_code=status.HTTP_204_NO_CONTENT)
async def delete_project(
    project_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Project).where(
            and_(
                Project.id == project_id,
                Project.user_id == current_user.id
            )
        )
    )
    project = result.scalar_one_or_none()
    
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail='Project not found'
        )
    
    await db.delete(project)
    await db.commit()
    
    return None


@router.post('/projects/{project_id}/duplicate', response_model=Project)
async def duplicate_project(
    project_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Project).where(
            and_(
                Project.id == project_id,
                Project.user_id == current_user.id
            )
        )
    )
    project = result.scalar_one_or_none()
    
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail='Project not found'
        )
    
    # Create duplicate
    duplicated_project = Project(
        user_id=current_user.id,
        title=f"{project.title} (Copy)",
        domain=project.domain,
        description=project.description,
        research_depth=project.research_depth,
        publication_year=project.publication_year,
        preferred_papers=project.preferred_papers,
        preferred_dataset_size=project.preferred_dataset_size,
        status=ProjectStatus.DRAFT
    )
    
    db.add(duplicated_project)
    await db.commit()
    await db.refresh(duplicated_project)
    
    return duplicated_project


@router.patch('/projects/{project_id}/archive', response_model=Project)
async def archive_project(
    project_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Project).where(
            and_(
                Project.id == project_id,
                Project.user_id == current_user.id
            )
        )
    )
    project = result.scalar_one_or_none()
    
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail='Project not found'
        )
    
    project.is_archived = not project.is_archived
    if project.is_archived:
        project.status = ProjectStatus.ARCHIVED
    
    await db.commit()
    await db.refresh(project)
    
    return project
