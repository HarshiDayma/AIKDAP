from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from typing import Optional
from app.db.database import get_db
from app.models.project import ResearchSession
from app.models.user import User
from app.schemas.project import (
    ResearchSessionCreate,
    ResearchSessionUpdate,
    ResearchSession,
    PaginatedResponse,
)
from app.api.auth import get_current_active_user

router = APIRouter()


@router.post('/research-sessions', response_model=ResearchSession, status_code=status.HTTP_201_CREATED)
async def create_research_session(
    session_data: ResearchSessionCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    # Verify user owns the project
    from app.models.project import Project
    project_result = await db.execute(
        select(Project).where(
            and_(
                Project.id == session_data.project_id,
                Project.user_id == current_user.id
            )
        )
    )
    project = project_result.scalar_one_or_none()
    
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail='Project not found'
        )
    
    db_session = ResearchSession(
        user_id=current_user.id,
        **session_data.model_dump()
    )
    db.add(db_session)
    await db.commit()
    await db.refresh(db_session)
    return db_session


@router.get('/research-sessions', response_model=PaginatedResponse)
async def get_research_sessions(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    project_id: Optional[int] = None,
    status: Optional[str] = None,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    query = select(ResearchSession).where(ResearchSession.user_id == current_user.id)
    
    if project_id:
        query = query.where(ResearchSession.project_id == project_id)
    
    if status:
        query = query.where(ResearchSession.status == status)
    
    # Get total count
    from sqlalchemy import func
    count_query = select(func.count()).select_from(query.subquery())
    total_result = await db.execute(count_query)
    total = total_result.scalar()
    
    # Apply pagination
    offset = (page - 1) * page_size
    query = query.order_by(ResearchSession.created_at.desc()).offset(offset).limit(page_size)
    
    result = await db.execute(query)
    sessions = result.scalars().all()
    
    total_pages = (total + page_size - 1) // page_size if total > 0 else 0
    
    return PaginatedResponse(
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        items=sessions
    )


@router.get('/research-sessions/{session_id}', response_model=ResearchSession)
async def get_research_session(
    session_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(ResearchSession).where(
            and_(
                ResearchSession.id == session_id,
                ResearchSession.user_id == current_user.id
            )
        )
    )
    session = result.scalar_one_or_none()
    
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail='Research session not found'
        )
    
    return session


@router.put('/research-sessions/{session_id}', response_model=ResearchSession)
async def update_research_session(
    session_id: int,
    session_data: ResearchSessionUpdate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(ResearchSession).where(
            and_(
                ResearchSession.id == session_id,
                ResearchSession.user_id == current_user.id
            )
        )
    )
    session = result.scalar_one_or_none()
    
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail='Research session not found'
        )
    
    for field, value in session_data.model_dump(exclude_unset=True).items():
        setattr(session, field, value)
    
    await db.commit()
    await db.refresh(session)
    
    return session


@router.delete('/research-sessions/{session_id}', status_code=status.HTTP_204_NO_CONTENT)
async def delete_research_session(
    session_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(ResearchSession).where(
            and_(
                ResearchSession.id == session_id,
                ResearchSession.user_id == current_user.id
            )
        )
    )
    session = result.scalar_one_or_none()
    
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail='Research session not found'
        )
    
    await db.delete(session)
    await db.commit()
    
    return None
