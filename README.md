# AIKDAP - AI Knowledge Discovery and Analytics Platform

A production-ready Multi-Agent AI Research Assistant platform that helps students, researchers, startups, and developers perform complete research for any project idea.

## Features

- **Multi-Agent Research System**: Parallel agents for paper search, internet research, dataset recommendation, and technology recommendation
- **LangGraph Orchestration**: Advanced workflow engine for coordinating research tasks
- **LLM-Powered Analysis**: Compare papers, identify research gaps, generate insights
- **RAG System**: Retrieval Augmented Generation for context-aware responses
- **Knowledge Layer**: Vector database for semantic search and knowledge storage
- **Synopsis Generation**: Generate complete research synopses with multiple export formats
- **Implementation Planning**: Generate detailed roadmaps and architecture recommendations
- **Professional Reports**: Comprehensive research reports with executive summaries

## Tech Stack

### Frontend
- React 18
- Vite
- TypeScript
- TailwindCSS
- React Query
- Shadcn UI
- React Router
- Axios
- Framer Motion

### Backend
- FastAPI
- Python 3.12
- Pydantic
- SQLAlchemy
- Alembic

### Database & Storage
- PostgreSQL
- Redis
- FAISS (development)
- Qdrant (production)
- MinIO (local)
- AWS S3 (production)

### AI & ML
- LangGraph
- OpenAI GPT
- Gemini
- Sentence Transformers
- PyMuPDF
- Unstructured

### Infrastructure
- Docker
- Docker Compose
- Nginx
- Celery
- Prometheus
- Grafana

## Project Structure

```
AIKDAP/
├── backend/                 # FastAPI backend
│   ├── app/
│   │   ├── api/            # API endpoints
│   │   ├── core/           # Core configuration
│   │   ├── models/         # SQLAlchemy models
│   │   ├── schemas/        # Pydantic schemas
│   │   ├── agents/         # LangGraph agents
│   │   ├── services/       # Business logic
│   │   ├── db/             # Database operations
│   │   └── utils/          # Utilities
│   ├── alembic/            # Database migrations
│   ├── tests/              # Backend tests
│   └── requirements.txt
├── frontend/               # React frontend
│   ├── src/
│   │   ├── components/    # React components
│   │   ├── pages/         # Page components
│   │   ├── services/      # API services
│   │   ├── hooks/         # Custom hooks
│   │   └── utils/         # Utilities
│   ├── public/
│   └── tests/             # Frontend tests
├── docker/                 # Docker configurations
├── nginx/                  # Nginx configuration
├── monitoring/             # Prometheus & Grafana
└── docs/                   # Documentation
```

## Installation

### Prerequisites

- Docker and Docker Compose
- Python 3.12
- Node.js 18+
- PostgreSQL 15+
- Redis 7+

### Quick Start with Docker

```bash
# Clone the repository
git clone <repository-url>
cd AIKDAP

# Copy environment file
cp .env.example .env

# Edit .env with your configuration
nano .env

# Start all services
docker-compose up -d

# Run database migrations
docker-compose exec backend alembic upgrade head

# Access the application
# Frontend: http://localhost:3000
# Backend API: http://localhost:8000
# API Docs: http://localhost:8000/docs
```

### Manual Installation

#### Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Setup environment variables
cp .env.example .env
# Edit .env with your configuration

# Run database migrations
alembic upgrade head

# Start the server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

#### Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

## Configuration

### Environment Variables

See `.env.example` for all required environment variables:

- Database configuration
- Redis configuration
- LLM API keys (OpenAI, Gemini)
- OAuth credentials (Google)
- Storage configuration
- Vector DB configuration

## Usage

### Starting a New Research

1. Navigate to the "New Research" page
2. Fill in the research form:
   - Project Title
   - Domain
   - Description
   - Research Depth
   - Publication Year
   - Preferred Papers
   - Preferred Dataset Size
   - LLM Provider
   - Model
3. Click "Generate" to start the research process

### Viewing Research History

- Access the "Research History" page to view all past research sessions
- Reopen, duplicate, or delete research sessions

### Exporting Reports

- Export reports in PDF, DOCX, Markdown, or JSON format
- Access from the Reports page or individual research sessions

## API Documentation

Once the backend is running, access the interactive API documentation at:
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## Testing

### Backend Tests

```bash
cd backend
pytest tests/ -v
```

### Frontend Tests

```bash
cd frontend
npm test
```

## Deployment

### Docker Deployment

```bash
# Build and start all services
docker-compose up -d --build

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

### Production Deployment

See `docs/deployment.md` for detailed production deployment instructions.

## Monitoring

- Prometheus: http://localhost:9090
- Grafana: http://localhost:3001
  - Default credentials: admin/admin

## Architecture

For detailed architecture documentation, see `docs/architecture.md`.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## License

MIT License

## Support

For issues and questions, please open an issue on GitHub.
