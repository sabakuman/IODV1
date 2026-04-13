# Hosting & Deployment Guide

This application is configured to follow the hosting requirements of the News Workflow system.

## Environment Variables
Create a `.env` file in the root directory based on `.env.example`:
```env
PORT=3001
DATABASE_PATH=./data/tasks.db
UPLOAD_DIR=./uploads
APP_SECRET=your_secret_key
```

## Process Management (PM2)
The application is configured to run with PM2 for auto-restart and persistence.

### Startup Command
To start the application with PM2:
```bash
pm2 start ecosystem.config.js --env production
```

### Persistence
To ensure PM2 starts on server reboot:
```bash
pm2 save
pm2 startup
```

## Database & Storage
- **SQLite**: The database is stored locally at the path specified in `DATABASE_PATH`. Ensure the service user has read/write permissions to this directory.
- **Uploads**: Files are stored in the directory specified by `UPLOAD_DIR`. Access to this folder is restricted and files are served as static assets without execution permissions.

## Backup Strategy
- **Database**: Regularly back up the file specified in `DATABASE_PATH`.
- **Uploads**: Regularly back up the directory specified in `UPLOAD_DIR`.

## Security
- Authentication is required for all task-related operations.
- File uploads are validated and stored securely.
- The application binds directly to `0.0.0.0` on the configured port.
