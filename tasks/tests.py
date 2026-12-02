import json
from datetime import date, timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase

from .models import Task

User = get_user_model()


class TaskFlowTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="alice",
            password="TestPassword123!",
        )
        self.client.force_login(self.user)

    def create_task(self, **kwargs):
        defaults = {
            "owner": self.user,
            "title": "Test task",
            "description": "",
        }
        defaults.update(kwargs)
        return Task.objects.create(**defaults)

    def post_json(self, url, data):
        return self.client.post(
            url,
            data=json.dumps(data),
            content_type="application/json",
        )
    
    def test_create_task(self):
        response = self.post_json(
            "/api/tasks/",
            {
                "title": "Learn Django testing",
                "description": "Write my first automated test",
            },
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(Task.objects.count(), 1)

        task = Task.objects.get()
        self.assertEqual(task.title, "Learn Django testing")
        self.assertEqual(
            task.description,
            "Write my first automated test",
        )
        self.assertEqual(task.priority, Task.Priority.MEDIUM)
        self.assertEqual(task.owner, self.user)

    def test_create_task_without_title(self):
        response = self.post_json(
            "/api/tasks/",
            {
                "title": "   ",
                "description": "This task has no title",
            },
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(Task.objects.count(), 0)

    def test_create_task_with_title_exceeding_max_length(self):
        response = self.post_json(
            "/api/tasks/",
            {
                "title": "A" * 201,
                "description": "",
            },
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(Task.objects.count(), 0)

    def test_create_task_with_priority(self):
        response = self.post_json(
            "/api/tasks/",
            {
                "title": "Prepare portfolio",
                "description": "Improve TaskFlow",
                "priority": "high",
            },
        )

        self.assertEqual(response.status_code, 201)

        task = Task.objects.get(title="Prepare portfolio")
        self.assertEqual(task.priority, Task.Priority.HIGH)
        self.assertEqual(response.json()["priority"], "high")

    def test_create_task_with_invalid_priority(self):
        response = self.post_json(
            "/api/tasks/",
            {
                "title": "Invalid priority task",
                "description": "",
                "priority": "urgent",
            },
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(Task.objects.count(), 0)

    # Task list tests

    def test_get_tasks_includes_priority(self):
        self.create_task(
            title="Review Python",
            priority=Task.Priority.LOW,
        )

        response = self.client.get("/api/tasks/list/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json()["tasks"][0]["priority"],
            "low",
        )

    # Task editing tests

    def test_edit_task(self):
        task = self.create_task(
            title="Original title",
            description="Original description",
        )

        response = self.post_json(
            f"/api/tasks/{task.id}/edit/",
            {
                "title": "Updated title",
                "description": "Updated description",
            },
        )

        self.assertEqual(response.status_code, 200)

        task.refresh_from_db()
        self.assertEqual(task.title, "Updated title")
        self.assertEqual(task.description, "Updated description")
        self.assertEqual(task.priority, Task.Priority.MEDIUM)

    def test_edit_task_without_title(self):
        task = self.create_task(
            title="Original title",
            description="Original description",
        )

        response = self.post_json(
            f"/api/tasks/{task.id}/edit/",
            {
                "title": "   ",
                "description": "Updated description",
            },
        )

        self.assertEqual(response.status_code, 400)

        task.refresh_from_db()
        self.assertEqual(task.title, "Original title")
        self.assertEqual(
            task.description,
            "Original description",
        )

    def test_edit_task_with_title_exceeding_max_length(self):
        task = self.create_task(title="Original title")
        response = self.post_json(
            f"/api/tasks/{task.id}/edit/",
            {
                "title": "A" * 201,
                "description": "",
            },
        )

        self.assertEqual(response.status_code, 400)

        task.refresh_from_db()
        self.assertEqual(task.title, "Original title")

    def test_edit_task_priority(self):
        task = self.create_task(
            title="Original title",
            priority=Task.Priority.LOW,
        )

        response = self.post_json(
            f"/api/tasks/{task.id}/edit/",
            {
                "title": "Updated title",
                "description": "Updated description",
                "priority": "high",
            },
        )

        self.assertEqual(response.status_code, 200)

        task.refresh_from_db()
        self.assertEqual(task.priority, Task.Priority.HIGH)
        self.assertEqual(response.json()["priority"], "high")

    def test_edit_task_preserves_due_date_when_omitted(self):
        future_date = date.today() + timedelta(days=5)

        task = self.create_task(
            title="Original title",
            description="Original description",
            due_date=future_date,
        )

        response = self.post_json(
            f"/api/tasks/{task.id}/edit/",
            {
                "title": "Updated title",
                "description": "Updated description",
            },
        )

        self.assertEqual(response.status_code, 200)

        task.refresh_from_db()
        self.assertEqual(task.title, "Updated title")
        self.assertEqual(task.due_date, future_date)
        self.assertEqual(
            response.json()["dueDate"],
            future_date.isoformat(),
        )

    # Task completion tests

    def test_complete_task(self):
        task = self.create_task(
            title="Test completion",
            description="Check task status",
        )

        response = self.post_json(
            f"/api/tasks/{task.id}/update/",
            {"completed": True},
        )

        self.assertEqual(response.status_code, 200)

        task.refresh_from_db()
        self.assertTrue(task.completed)

    # Task deletion tests

    def test_delete_task(self):
        task = self.create_task(
            title="Task to delete",
            description="Check deletion",
        )

        response = self.client.post(
            f"/api/tasks/{task.id}/delete/",
        )

        self.assertEqual(response.status_code, 200)
        self.assertFalse(Task.objects.filter(id=task.id).exists())

    # Due date tests

    def test_create_task_with_future_due_date(self):
        future_date = date.today() + timedelta(days=7)

        response = self.post_json(
            "/api/tasks/",
            {
                "title": "Finish TaskFlow",
                "description": "Complete due date tests",
                "dueDate": future_date.isoformat(),
            },
        )

        self.assertEqual(response.status_code, 201)

        task = Task.objects.get(title="Finish TaskFlow")
        self.assertEqual(task.due_date, future_date)
        self.assertEqual(
            response.json()["dueDate"],
            future_date.isoformat(),
        )

    def test_create_task_with_today_as_due_date(self):
        today = date.today()

        response = self.post_json(
            "/api/tasks/",
            {
                "title": "Finish today's work",
                "dueDate": today.isoformat(),
            },
        )

        self.assertEqual(response.status_code, 201)

        task = Task.objects.get(title="Finish today's work")
        self.assertEqual(task.due_date, today)

    def test_create_task_rejects_past_due_date(self):
        yesterday = date.today() - timedelta(days=1)

        response = self.post_json(
            "/api/tasks/",
            {
                "title": "Past deadline",
                "dueDate": yesterday.isoformat(),
            },
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(Task.objects.count(), 0)

    def test_create_task_rejects_invalid_due_date(self):
        response = self.post_json(
            "/api/tasks/",
            {
                "title": "Invalid date task",
                "dueDate": "not-a-date",
            },
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(Task.objects.count(), 0)

    def test_create_task_without_due_date(self):
        response = self.post_json(
            "/api/tasks/",
            {
                "title": "Task without deadline",
                "description": "A deadline is optional",
            },
        )

        self.assertEqual(response.status_code, 201)

        task = Task.objects.get(title="Task without deadline")
        self.assertIsNone(task.due_date)
        self.assertIsNone(response.json()["dueDate"])

    def test_get_tasks_includes_due_date(self):
        future_date = date.today() + timedelta(days=3)

        self.create_task(
            title="Read due date from API",
            due_date=future_date,
        )

        response = self.client.get("/api/tasks/list/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json()["tasks"][0]["dueDate"],
            future_date.isoformat(),
        )

    # Authentication tests

    def test_task_api_requires_login(self):
        self.client.logout()

        response = self.client.get("/api/tasks/list/")

        self.assertEqual(response.status_code, 401)
        self.assertEqual(
            response.json()["error"],
            "Authentication required",
        )

    def test_all_task_endpoints_require_login(self):
        task = self.create_task(title="Protected task")
        self.client.logout()

        endpoints = [
            ("get", "/api/tasks/list/", None),
            (
                "post",
                "/api/tasks/",
                {
                    "title": "New task",
                    "description": "",
                },
            ),
            (
                "post",
                f"/api/tasks/{task.id}/edit/",
                {
                    "title": "Changed task",
                    "description": "",
                },
            ),
            (
                "post",
                f"/api/tasks/{task.id}/update/",
                {
                    "completed": True,
                },
            ),
            (
                "post",
                f"/api/tasks/{task.id}/delete/",
                None,
            ),
        ]

        for method, url, data in endpoints:
            with self.subTest(method=method, url=url):
                if method == "get":
                    response = self.client.get(url)
                elif data is None:
                    response = self.client.post(url)
                else:
                    response = self.post_json(url, data)

                self.assertEqual(response.status_code, 401)

    def test_dashboard_requires_login(self):
        self.client.logout()

        response = self.client.get("/")

        self.assertEqual(response.status_code, 302)
        self.assertIn("/accounts/login/", response.url)

    # Task ownership tests

    def test_user_only_sees_their_own_tasks(self):
        self.create_task(title="Alice's task")

        bob = User.objects.create_user(
            username="bob",
            password="AnotherPassword123!",
        )
        Task.objects.create(
            owner=bob,
            title="Bob's private task",
        )

        response = self.client.get("/api/tasks/list/")

        self.assertEqual(response.status_code, 200)

        tasks = response.json()["tasks"]
        self.assertEqual(len(tasks), 1)
        self.assertEqual(tasks[0]["title"], "Alice's task")

    def test_user_cannot_edit_another_users_task(self):
        bob = User.objects.create_user(
            username="bob",
            password="AnotherPassword123!",
        )
        task = Task.objects.create(
            owner=bob,
            title="Bob's private task",
        )

        response = self.post_json(
            f"/api/tasks/{task.id}/edit/",
            {
                "title": "Stolen task",
                "description": "",
            },
        )

        self.assertEqual(response.status_code, 404)

        task.refresh_from_db()
        self.assertEqual(task.title, "Bob's private task")

    def test_user_cannot_complete_another_users_task(self):
        bob = User.objects.create_user(
            username="bob",
            password="AnotherPassword123!",
        )
        task = Task.objects.create(
            owner=bob,
            title="Bob's private task",
        )

        response = self.post_json(
            f"/api/tasks/{task.id}/update/",
            {"completed": True},
        )

        self.assertEqual(response.status_code, 404)

        task.refresh_from_db()
        self.assertFalse(task.completed)

    def test_user_cannot_delete_another_users_task(self):
        bob = User.objects.create_user(
            username="bob",
            password="AnotherPassword123!",
        )
        task = Task.objects.create(
            owner=bob,
            title="Bob's private task",
        )

        response = self.client.post(
            f"/api/tasks/{task.id}/delete/",
        )

        self.assertEqual(response.status_code, 404)
        self.assertTrue(Task.objects.filter(id=task.id).exists())

    def test_edit_task_with_invalid_priority(self):
        task = self.create_task(
            title="Original title",
            priority=Task.Priority.LOW,
        )

        response = self.post_json(
            f"/api/tasks/{task.id}/edit/",
            {
                "title": "Updated title",
                "description": "",
                "priority": "urgent",
            },
        )

        self.assertEqual(response.status_code, 400)

        task.refresh_from_db()
        self.assertEqual(task.title, "Original title")
        self.assertEqual(task.priority, Task.Priority.LOW)

    def test_edit_task_with_invalid_due_date(self):
        task = self.create_task(
            title="Original title",
            due_date=date.today() + timedelta(days=5),
        )

        response = self.post_json(
            f"/api/tasks/{task.id}/edit/",
            {
                "title": "Updated title",
                "description": "",
                "dueDate": "not-a-date",
            },
        )

        self.assertEqual(response.status_code, 400)

        task.refresh_from_db()
        self.assertEqual(task.title, "Original title")
        self.assertEqual(
            task.due_date,
            date.today() + timedelta(days=5),
        )
        
