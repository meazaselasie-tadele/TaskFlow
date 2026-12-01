from datetime import date
from functools import wraps
import json

from django.contrib.auth.decorators import login_required
from django.contrib.auth.forms import UserCreationForm
from django.http import JsonResponse
from django.shortcuts import render, redirect
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_POST

from .models import Task


def api_login_required(view_func):
    """Return JSON instead of redirecting unauthenticated API requests."""

    @wraps(view_func)
    def wrapper(request, *args, **kwargs):
        if not request.user.is_authenticated:
            return JsonResponse(
                {"error": "Authentication required"},
                status=401,
            )

        return view_func(request, *args, **kwargs)

    return wrapper


@login_required
@ensure_csrf_cookie
def home(request):
    return render(request, "index.html")


def parse_due_date(value):
    """Validate a due date and allow an empty date."""

    if value is None or value == "":
        return None

    if not isinstance(value, str):
        raise ValueError("Due date must be text in YYYY-MM-DD format")

    try:
        parsed_date = date.fromisoformat(value)
    except ValueError:
        raise ValueError("Please enter a valid date in YYYY-MM-DD format")

    if parsed_date.isoformat() != value:
        raise ValueError("Due date must use YYYY-MM-DD format")

    if parsed_date < date.today():
        raise ValueError("Due date cannot be in the past")

    return parsed_date


def get_due_date_value(task):
    """Convert the model date into a JSON-friendly string."""

    if task.due_date is None:
        return None

    return task.due_date.isoformat()


@api_login_required
@require_GET
def get_tasks(request):
    tasks = Task.objects.filter(owner=request.user).order_by("-created_at")

    task_data = [
        {
            "id": task.id,
            "title": task.title,
            "description": task.description,
            "status": "Completed" if task.completed else "To Do",
            "priority": task.priority,
            "dueDate": get_due_date_value(task),
            "createdAt": task.created_at.isoformat(),
        }
        for task in tasks
    ]

    return JsonResponse({"tasks": task_data})


@api_login_required
@require_POST
def create_task(request):
    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse(
            {"error": "Invalid JSON data"},
            status=400,
        )

    if not isinstance(data, dict):
        return JsonResponse(
            {"error": "Expected a JSON object"},
            status=400,
        )

    title = data.get("title", "")
    description = data.get("description", "")
    priority = data.get("priority", Task.Priority.MEDIUM)

    if not isinstance(title, str) or not isinstance(description, str):
        return JsonResponse(
            {"error": "Title and description must be text"},
            status=400,
        )

    if priority not in Task.Priority.values:
        return JsonResponse(
            {"error": "Priority must be high, medium, or low"},
            status=400,
        )

    try:
        due_date = parse_due_date(data.get("dueDate"))
    except ValueError as error:
        return JsonResponse(
            {"error": str(error)},
            status=400,
        )

    title = title.strip()
    description = description.strip()

    if not title:
        return JsonResponse(
            {"error": "Task title is required"},
            status=400,
        )
    if len(title) > 200:
        return JsonResponse(
            {"error": "Task title cannot exceed 200 characters"},
            status=400,
        )

    task = Task.objects.create(
        owner=request.user,
        title=title,
        description=description,
        priority=priority,
        due_date=due_date,
    )

    return JsonResponse(
        {
            "id": task.id,
            "title": task.title,
            "description": task.description,
            "status": "To Do",
            "priority": task.priority,
            "dueDate": get_due_date_value(task),
            "createdAt": task.created_at.isoformat(),
        },
        status=201,
    )


@api_login_required
@require_POST
def update_task(request, task_id):
    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse(
            {"error": "Invalid JSON data"},
            status=400,
        )

    if not isinstance(data, dict):
        return JsonResponse(
            {"error": "Expected a JSON object"},
            status=400,
        )

    completed = data.get("completed")

    if not isinstance(completed, bool):
        return JsonResponse(
            {"error": "Completed must be true or false"},
            status=400,
        )

    try:
        task = Task.objects.get(id=task_id, owner=request.user)
    except Task.DoesNotExist:
        return JsonResponse(
            {"error": "Task not found"},
            status=404,
        )

    task.completed = completed
    task.save(update_fields=["completed"])

    return JsonResponse(
        {
            "id": task.id,
            "completed": task.completed,
            "status": "Completed" if task.completed else "To Do",
            "priority": task.priority,
            "dueDate": get_due_date_value(task),
        }
    )


@api_login_required
@require_POST
def edit_task(request, task_id):
    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse(
            {"error": "Invalid JSON data"},
            status=400,
        )

    if not isinstance(data, dict):
        return JsonResponse(
            {"error": "Expected a JSON object"},
            status=400,
        )

    title = data.get("title", "")
    description = data.get("description", "")

    if not isinstance(title, str) or not isinstance(description, str):
        return JsonResponse(
            {"error": "Title and description must be text"},
            status=400,
        )

    title = title.strip()
    description = description.strip()

    if not title:
        return JsonResponse(
            {"error": "Task title is required"},
            status=400,
        )
    if len(title) > 200:
        return JsonResponse(
            {"error": "Task title cannot exceed 200 characters"},
            status=400,
        )

    try:
        task = Task.objects.get(id=task_id, owner=request.user)
    except Task.DoesNotExist:
        return JsonResponse(
            {"error": "Task not found"},
            status=404,
        )

    priority = data.get("priority", task.priority)

    if priority not in Task.Priority.values:
        return JsonResponse(
            {"error": "Priority must be high, medium, or low"},
            status=400,
        )

    if "dueDate" in data:
        try:
            due_date = parse_due_date(data["dueDate"])
        except ValueError as error:
            return JsonResponse(
                {"error": str(error)},
                status=400,
            )

        task.due_date = due_date

    task.title = title
    task.description = description
    task.priority = priority

    update_fields = ["title", "description", "priority"]

    if "dueDate" in data:
        update_fields.append("due_date")

    task.save(update_fields=update_fields)

    return JsonResponse(
        {
            "id": task.id,
            "title": task.title,
            "description": task.description,
            "status": "Completed" if task.completed else "To Do",
            "priority": task.priority,
            "dueDate": get_due_date_value(task),
        }
    )


@api_login_required
@require_POST
def delete_task(request, task_id):
    try:
        task = Task.objects.get(id=task_id, owner=request.user)
    except Task.DoesNotExist:
        return JsonResponse(
            {"error": "Task not found"},
            status=404,
        )

    task.delete()

    return JsonResponse(
        {
            "message": "Task deleted successfully",
            "id": task_id,
        }
    )


def register(request):
    if request.method == "POST":
        form = UserCreationForm(request.POST)

        if form.is_valid():
            form.save()
            return redirect("login")
    else:
        form = UserCreationForm()

    return render(
        request,
        "registration/register.html",
        {"form": form},
    )
