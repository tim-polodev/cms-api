# Node.js CMS API

A flexible and scalable Content Management System (CMS) API built with Node.js, Express, and Sequelize ORM.

## Features

- RESTful API architecture
- PostgreSQL database integration with Sequelize ORM
- Support for articles management
- File storage with AWS S3 and/or MinIO
- Rate limiting for API protection
- CORS configuration
- Scheduled tasks with node-cron
- Docker containerization
- Environment variable configuration
- Database migrations
- Input validation with Yup

## Prerequisites

- Node.js 18 or higher
- PostgreSQL
- Docker and Docker Compose (optional for containerized deployment)
- MinIO server or AWS S3 account (for file storage)

## Environment Variables

Create a `.env` file in the root directory with the following variables:

```

# Server Configuration
PORT=3000
NODE_ENV=development
CORS_ALLOWED_ORIGINS=http://localhost:3000,https://example.com
ALLOWED_REQUESTS_PER_MINUTE=100

# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=cms_db
DB_USER=postgres
DB_PASSWORD=your_password

# Object Storage Configuration
SUPPORTED_OBJECT_STORAGE_SERVICES=s3,minio

# AWS S3 Configuration (required if using S3)
AWS_ACCESS_KEY_ID=your_aws_access_key
AWS_SECRET_ACCESS_KEY=your_aws_secret_key
AWS_REGION=us-east-1
BUCKET_NAME=your_bucket_name

# MinIO Configuration (required if using MinIO)
MINIO_ENDPOINT=localhost
MINIO_PORT=9000
MINIO_AK=minioadmin
MINIO_SK=minioadmin
MINIO_SSL_ENABLED=false
MINIO_PRESIGNED_UPLOAD_URL_EXPIRE_TIME=300
CMS_MINIO_PUBLIC_BUCKET_NAME=cms-public
CMS_MINIO_PRIVATE_BUCKET_NAME=cms-private
```

> **Note:** You can configure either S3, MinIO, or both by setting the `SUPPORTED_OBJECT_STORAGE_SERVICES` variable.

## Installation

### Local Development

1. Clone the repository:
   ```bash
   git clone [repository-url]
   cd nodejs-cms-api
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Run database migrations:
   ```bash
   npm run dev_db_migrate
   ```

4. Start the development server:
   ```bash
   npm run dev
   ```

### Docker Deployment

1. Build and start the containers:
   ```bash
   docker-compose up -d
   ```

2. Run migrations inside the container:
   ```bash
   docker-compose exec api npm run prod_db_migrate
   ```

## API Endpoints

### Articles

- `GET /articles` - Get all articles
- `GET /articles/:id` - Get article by ID
- `POST /articles` - Create a new article
- `PUT /articles/:id` - Update an article
- `DELETE /articles/:id` - Delete an article

### Health Check

- `GET /health-check` - Check API service status

## Database Migrations

### Create a migration

```bash
npm run create_migration migration_name
```

### Run migrations in development

```shell script
npm run dev_db_migrate
```

### Run migrations in production

```shell script
npm run prod_db_migrate
```

## Storage Configuration

The API supports both AWS S3 and MinIO as object storage solutions. You can configure one or both options:

### AWS S3 Configuration

Ensure you have the following environment variables set:

- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `AWS_REGION`
- `BUCKET_NAME`

### MinIO Configuration

Ensure you have the following environment variables set:

- `MINIO_ENDPOINT`
- `MINIO_PORT`
- `MINIO_AK` (Access Key)
- `MINIO_SK` (Secret Key)
- `MINIO_SSL_ENABLED`
- `CMS_MINIO_PUBLIC_BUCKET_NAME`
- `CMS_MINIO_PRIVATE_BUCKET_NAME`

## Testing

Run tests with Jest:

```shell script
npm test
```

## Debug Mode

Start the server in debug mode:

```shell script
npm run debug
```

## Project Structure

```
nodejs-cms-api/
├── config/               # Configuration files
├── consts/               # Constant values
├── controllers/          # Request handlers
├── crons/                # Scheduled tasks
├── data/                 # Static data files
├── libs/                 # Reusable libraries
├── middlewares/          # Express middlewares
├── migrations/           # Sequelize migrations
├── models/               # Sequelize models
├── routes/               # API routes
├── scripts/              # Utility scripts
├── seeders/              # Database seeders
├── services/             # Business logic
├── utils/                # Helper functions
├── .env                  # Environment variables
├── .gitignore            # Git ignore file
├── docker-compose.yml    # Docker Compose configuration
├── Dockerfile            # Docker build configuration
├── index.js              # Application entry point
├── jest.config.js        # Jest configuration
├── package.json          # Project dependencies
└── README.md             # Project documentation
```