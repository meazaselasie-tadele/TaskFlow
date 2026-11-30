# TaskFlow

A Django-powered task management application for organizing daily work, tracking progress, and managing tasks efficiently.

## Features

- **User Authentication:** Register, log in, and log out.
- **Task Management:** Create, view, edit, and delete tasks.
- **Task Status:** Mark tasks as completed or incomplete.
- **Priority Levels:** Organize tasks by High, Medium, and Low priority.
- **Due Dates:** Set deadlines and identify overdue tasks.
- **Personal Task Management:** Each user can access and manage their own tasks.
- **Dashboard:** View task statistics and monitor progress.
- **Data Persistence:** Store tasks using an SQLite database.

## Technologies

- **Backend:** Python, Django
- **Frontend:** HTML, CSS, JavaScript
- **Database:** SQLite
- **Version Control:** Git

## Project Structure

```text
TaskFlow/
│
├── config/
│   ├── settings.py
│   ├── urls.py
│   ├── asgi.py
│   └── wsgi.py
│
├── tasks/
│   ├── migrations/
│   ├── admin.py
│   ├── apps.py
│   ├── models.py
│   ├── tests.py
│   └── views.py
│
├── frontend/
│   ├── registration/
│   │   ├── login.html
│   │   └── register.html
│   ├── index.html
│   ├── style.css
│   └── script.js
│
├── .env.example
├── .gitignore
├── manage.py
├── requirements.txt
└── README.md
```

## Getting Started

Follow these steps to run TaskFlow locally.

### 1. Clone the repository

```bash
git clone https://github.com/meazaselasie-tadele/TaskFlow.git
cd TaskFlow
```

### 2. Create a virtual environment

```bash
python -m venv .venv
```

Activate it on Windows:

```powershell
.venv\Scripts\Activate.ps1
```

### 3. Install dependencies

```bash
pip install -r requirements.txt
```

### 4. Configure environment variables

Create a `.env` file in the project root.

You can use `.env.example` as a reference and add your own generated Django secret key:

```env
SECRET_KEY=your-generated-secret-key
```

Generate a new secret key using:

```bash
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

Copy the generated value into your local `.env` file.

**Important:** Never commit your actual `.env` file or expose your secret key.

### 5. Apply database migrations

```bash
python manage.py migrate
```

### 6. Create an administrator account

```bash
python manage.py createsuperuser
```

Follow the prompts to create your administrator account.

### 7. Run the development server

```bash
python manage.py runserver
```

Open the application at:

http://127.0.0.1:8000/

## Running Tests

Run the Django test suite with:

```bash
python manage.py test
```

## Project Status

TaskFlow is a personal portfolio project built to demonstrate Django backend development, database integration, user authentication, and task management functionality.