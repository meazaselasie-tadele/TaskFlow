
const form = document.querySelector("#task-form");
const titleInput = document.querySelector("#task-title");
const descriptionInput = document.querySelector("#task-description");
const priorityInput = document.querySelector("#task-priority");
const dueDateInput = document.querySelector("#task-due-date");
const tasksContainer = document.querySelector("#tasks-container");

const totalCount = document.querySelector("#total-count");
const completedCount = document.querySelector("#completed-count");
const pendingCount = document.querySelector("#pending-count");
const listCount = document.querySelector("#list-count");

const progressFill = document.querySelector("#progress-fill");
const progressPercent = document.querySelector("#progress-percent");
const progressTrack = document.querySelector("#progress-track");
const progressMessage = document.querySelector("#progress-message");
const progressFraction = document.querySelector("#progress-fraction");

// Edit dialog elements
const editModal = document.querySelector("#edit-modal");
const editForm = document.querySelector("#edit-task-form");
const editTitleInput = document.querySelector("#edit-task-title");
const editDescriptionInput = document.querySelector("#edit-task-description");
const editPriorityInput = document.querySelector("#edit-task-priority");
const editDueDateInput = document.querySelector("#edit-task-due-date");
const clearEditDueDateButton = document.querySelector("#clear-edit-due-date");
const editModalError = document.querySelector("#edit-modal-error");

// Delete confirmation elements
const deleteModal = document.querySelector("#delete-modal");
const deleteTaskName = document.querySelector("#delete-task-name");
const deleteModalCancel = document.querySelector("#delete-modal-cancel");
const deleteModalConfirm = document.querySelector("#delete-modal-confirm");

// Toast notification container
const toastContainer = document.querySelector("#toast-container");

let tasks = [];
let editingTaskId = null;
let deletingTaskId = null;
let toastCounter = 0;

// Read the current CSRF token from Django's cookie.
function getCsrfToken() {
    const cookie = document.cookie
        .split("; ")
        .find(function (row) {
            return row.startsWith("csrftoken=");
        });

    return cookie
        ? decodeURIComponent(cookie.substring("csrftoken=".length))
        : null;
}

// Get today's date in local YYYY-MM-DD format.
function getLocalToday() {
    const today = new Date();

    return [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, "0"),
        String(today.getDate()).padStart(2, "0")
    ].join("-");
}

// Prevent selecting a past due date in either task form.
function setMinimumDueDate() {
    const today = getLocalToday();

    if (dueDateInput) {
        dueDateInput.min = today;
    }

    if (editDueDateInput) {
        editDueDateInput.min = today;
    }
}

// Read JSON safely so an unexpected server response doesn't break the UI.
async function readResponse(response) {
    try {
        return await response.json();
    } catch {
        return {};
    }
}

// Display a notification inside TaskFlow instead of a browser alert.
function showToast(message, type = "success") {
    if (!toastContainer) {
        console.log(message);
        return;
    }

    const toast = createElement("div", "toast toast-" + type);
    toast.setAttribute("role", type === "error" ? "alert" : "status");

    const messageElement = createElement("span", "toast-message", message);

    const closeButton = createButton(
        "×",
        "toast-close",
        "Dismiss notification",
        function () {
            toast.remove();
        }
    );

    toast.append(messageElement, closeButton);
    toastContainer.appendChild(toast);

    // Remove older notifications after a short period.
    const currentToast = ++toastCounter;

    window.setTimeout(function () {
        if (toast.isConnected) {
            toast.remove();
        }
    }, 4000);

    return currentToast;
}

// Open or close a modal while keeping its accessibility state updated.
function setModalOpen(modal, isOpen) {
    if (!modal) {
        return;
    }

    modal.hidden = !isOpen;
    modal.classList.toggle("is-open", isOpen);
    modal.setAttribute("aria-hidden", String(!isOpen));

    if (isOpen) {
        document.body.classList.add("modal-open");
    } else if (
        !document.querySelector(
            "#edit-modal.is-open, #delete-modal.is-open"
        )
    ) {
        document.body.classList.remove("modal-open");
    }
}

function closeEditModal() {
    setModalOpen(editModal, false);
    editingTaskId = null;

    if (editModalError) {
        editModalError.textContent = "";
        editModalError.hidden = true;
    }

    if (editForm) {
        editForm.reset();
    }
}

function closeDeleteModal() {
    setModalOpen(deleteModal, false);
    deletingTaskId = null;
}

// Set today's date as the minimum for date inputs.
setMinimumDueDate();

async function loadTasks() {
    try {
        const response = await fetch("/api/tasks/list/");

        if (!response.ok) {
            throw new Error("Could not load tasks from Django.");
        }

        const data = await readResponse(response);

        if (!Array.isArray(data.tasks)) {
            throw new Error("The server returned an unexpected task list.");
        }

        tasks = data.tasks;
        renderTasks();
    } catch (error) {
        console.error("Error loading tasks:", error);

        tasksContainer.replaceChildren();

        tasksContainer.appendChild(
            createElement(
                "p",
                "",
                "Could not load your tasks. Please refresh the page."
            )
        );

        showToast("Could not load your tasks. Please refresh the page.", "error");
    }
}

function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== undefined) {
        element.textContent = text;
    }

    return element;
}

function createButton(text, className, label, action) {
    const button = createElement("button", className, text);

    button.type = "button";
    button.setAttribute("aria-label", label);
    button.addEventListener("click", action);

    return button;
}

function updateStatistics() {
    const total = tasks.length;

    const completed = tasks.filter(function (task) {
        return task.status === "Completed";
    }).length;

    const pending = total - completed;

    const percentage = total === 0
        ? 0
        : Math.round((completed / total) * 100);

    totalCount.textContent = total;
    completedCount.textContent = completed;
    pendingCount.textContent = pending;

    listCount.textContent =
        total + (total === 1 ? " task" : " tasks");

    progressPercent.textContent = percentage + "%";
    progressFill.style.width = percentage + "%";
    progressTrack.setAttribute("aria-valuenow", percentage);

    progressFraction.textContent =
        completed + " of " + total + " tasks";

    if (total === 0) {
        progressMessage.textContent =
            "Your journey starts with one task.";
    } else if (percentage === 100) {
        progressMessage.textContent =
            "Amazing! You've completed everything on your list.";
    } else if (percentage >= 50) {
        progressMessage.textContent =
            "You're making great progress. Keep it up!";
    } else {
        progressMessage.textContent =
            "Every completed task brings you one step closer.";
    }
}

function formatDueDate(value) {
    if (!value) {
        return "";
    }

    const parts = value.split("-").map(Number);

    if (parts.length !== 3 || parts.some(Number.isNaN)) {
        return "";
    }

    const [year, month, day] = parts;
    const date = new Date(year, month - 1, day);

    if (
        date.getFullYear() !== year ||
        date.getMonth() !== month - 1 ||
        date.getDate() !== day
    ) {
        return "";
    }

    return date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric"
    });
}

function isOverdue(task) {
    if (!task.dueDate || task.status === "Completed") {
        return false;
    }

    return task.dueDate < getLocalToday();
}

function displayTask(taskData, index) {
    const isCompleted = taskData.status === "Completed";
    const overdue = isOverdue(taskData);

    const task = createElement(
        "article",
        isCompleted ? "task task-done" : "task"
    );

    const completeButton = createButton(
        isCompleted ? "✓" : "",
        "task-check",
        isCompleted
            ? "Mark " + taskData.title + " as to do"
            : "Complete " + taskData.title,
        function () {
            updateTaskStatus(index);
        }
    );

    const content = createElement("div", "task-content");
    const titleRow = createElement("div", "task-title-row");
    const heading = createElement("h3", "", taskData.title);

    const status = createElement(
        "span",
        isCompleted
            ? "task-status status-completed"
            : "task-status status-todo",
        isCompleted ? "Completed" : "To do"
    );

    const allowedPriorities = ["high", "medium", "low"];

    const priorityValue = allowedPriorities.includes(taskData.priority)
        ? taskData.priority
        : "medium";

    const priorityLabel =
        priorityValue.charAt(0).toUpperCase() + priorityValue.slice(1);

    const priorityBadge = createElement(
        "span",
        "task-priority priority-" + priorityValue,
        priorityLabel + " priority"
    );

    titleRow.append(heading, status, priorityBadge);

    const description = createElement(
        "p",
        "",
        taskData.description || "No description provided."
    );

    const meta = createElement("div", "task-meta");

    const createdAt = createElement(
        "span",
        "",
        taskData.createdAt
            ? formatDate(taskData.createdAt)
            : "Saved task"
    );

    const metaDot = createElement("span", "task-meta-dot");

    const metaLabel = createElement(
        "span",
        "",
        isCompleted ? "Nice work" : "On your list"
    );

    meta.append(createdAt, metaDot, metaLabel);

    if (taskData.dueDate) {
        const dueDate = createElement(
            "span",
            overdue ? "task-due-date overdue" : "task-due-date",
            (overdue ? "Overdue · " : "Due · ") +
                formatDueDate(taskData.dueDate)
        );

        meta.appendChild(dueDate);
    }

    content.append(titleRow, description, meta);

    const actions = createElement("div", "task-actions");

    const editButton = createButton(
        "Edit",
        "task-action edit-task",
        "Edit " + taskData.title,
        function () {
            editTask(taskData.id);
        }
    );

    const deleteButton = createButton(
        "×",
        "task-action delete-task",
        "Delete " + taskData.title,
        function () {
            openDeleteModal(taskData.id);
        }
    );

    actions.append(editButton, deleteButton);
    task.append(completeButton, content, actions);

    tasksContainer.appendChild(task);
}

async function updateTaskStatus(index) {
    const task = tasks[index];

    if (!task) {
        return;
    }

    const newCompletedStatus = task.status !== "Completed";
    const csrfToken = getCsrfToken();

    if (!csrfToken) {
        showToast("Security token not found. Please refresh the page.", "error");
        return;
    }

    try {
        const response = await fetch(
            "/api/tasks/" + task.id + "/update/",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-CSRFToken": csrfToken
                },
                body: JSON.stringify({
                    completed: newCompletedStatus
                })
            }
        );

        const data = await readResponse(response);

        if (!response.ok) {
            showToast(data.error || "Could not update the task.", "error");
            return;
        }

        task.status = data.status;
        renderTasks();

        showToast(
            newCompletedStatus
                ? "Task marked as completed."
                : "Task marked as to do."
        );
    } catch (error) {
        console.error("Error updating task:", error);
        showToast("Could not connect to Django. Check the server.", "error");
    }
}

// Open the edit dialog and fill it with the selected task's current values.
function editTask(taskId) {
    const task = tasks.find(function (item) {
        return item.id === taskId;
    });

    if (!task || !editModal || !editForm) {
        showToast("The edit dialog could not be opened.", "error");
        return;
    }

    editingTaskId = task.id;

    editTitleInput.value = task.title || "";
    editDescriptionInput.value = task.description || "";
    editPriorityInput.value = ["high", "medium", "low"].includes(task.priority)
        ? task.priority
        : "medium";
    editDueDateInput.value = task.dueDate || "";

    editDueDateInput.min = getLocalToday();

    if (editModalError) {
        editModalError.textContent = "";
        editModalError.hidden = true;
    }

    setModalOpen(editModal, true);
    editTitleInput.focus();
}

// Clear the due date without clearing the rest of the edit form.
if (clearEditDueDateButton) {
    clearEditDueDateButton.addEventListener("click", function () {
        editDueDateInput.value = "";
        editDueDateInput.focus();
    });
}

// Save title, description, priority, and due date together.
if (editForm) {
    editForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const task = tasks.find(function (item) {
            return item.id === editingTaskId;
        });

        if (!task) {
            closeEditModal();
            showToast("This task could not be found. Refresh and try again.", "error");
            return;
        }

        const title = editTitleInput.value.trim();
        const description = editDescriptionInput.value.trim();
        const priority = editPriorityInput.value;
        const dueDate = editDueDateInput.value;

        if (!title) {
            showEditError("Task title is required.");
            editTitleInput.focus();
            return;
        }

        if (!["high", "medium", "low"].includes(priority)) {
            showEditError("Please select a valid priority.");
            editPriorityInput.focus();
            return;
        }

        if (dueDate && dueDate < getLocalToday()) {
            showEditError("Due date cannot be in the past.");
            editDueDateInput.focus();
            return;
        }

        const csrfToken = getCsrfToken();

        if (!csrfToken) {
            showEditError("Security token not found. Please refresh the page.");
            return;
        }

        const submitButton = editForm.querySelector('[type="submit"]');

        if (submitButton) {
            submitButton.disabled = true;
        }

        try {
            const response = await fetch(
                "/api/tasks/" + task.id + "/edit/",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "X-CSRFToken": csrfToken
                    },
                    body: JSON.stringify({
                        title: title,
                        description: description,
                        priority: priority,
                        dueDate: dueDate
                    })
                }
            );

            const data = await readResponse(response);

            if (!response.ok) {
                showEditError(data.error || "Could not save your changes.");
                return;
            }

            // Update the local copy after Django confirms the save.
            task.title = data.title ?? title;
            task.description = data.description ?? description;
            task.priority = data.priority ?? priority;

            // An empty date means the user intentionally cleared it.
            task.dueDate = data.dueDate ?? (dueDate || null);

            closeEditModal();
            renderTasks();
            showToast("Task updated successfully.");
        } catch (error) {
            console.error("Error editing task:", error);
            showEditError("Could not connect to Django. Check the server.");
        } finally {
            if (submitButton) {
                submitButton.disabled = false;
            }
        }
    });
}

function showEditError(message) {
    if (editModalError) {
        editModalError.textContent = message;
        editModalError.hidden = false;
    } else {
        showToast(message, "error");
    }
}

// Connect the edit dialog's close and cancel buttons.
const editModalClose = document.querySelector("#edit-modal-close");
const editModalCancel = document.querySelector("#edit-modal-cancel");

if (editModalClose) {
    editModalClose.addEventListener("click", closeEditModal);
}

if (editModalCancel) {
    editModalCancel.addEventListener("click", closeEditModal);
}

// Clicking the dark backdrop closes the dialog, but clicking inside it does not.
if (editModal) {
    editModal.addEventListener("click", function (event) {
        if (event.target === editModal) {
            closeEditModal();
        }
    });
}

// Open the custom delete confirmation dialog.
function openDeleteModal(taskId) {
    const task = tasks.find(function (item) {
        return item.id === taskId;
    });

    if (!task || !deleteModal) {
        showToast("The delete confirmation could not be opened.", "error");
        return;
    }

    deletingTaskId = task.id;

    if (deleteTaskName) {
        deleteTaskName.textContent = '"' + task.title + '"';
    }

    setModalOpen(deleteModal, true);

    if (deleteModalCancel) {
        deleteModalCancel.focus();
    }
}

// Cancel deletion without making a server request.
if (deleteModalCancel) {
    deleteModalCancel.addEventListener("click", closeDeleteModal);
}

if (deleteModal) {
    deleteModal.addEventListener("click", function (event) {
        if (event.target === deleteModal) {
            closeDeleteModal();
        }
    });
}

// Delete only after the user confirms in the TaskFlow dialog.
if (deleteModalConfirm) {
    deleteModalConfirm.addEventListener("click", async function () {
        const taskId = deletingTaskId;
        const task = tasks.find(function (item) {
            return item.id === taskId;
        });

        if (!task) {
            closeDeleteModal();
            return;
        }

        const csrfToken = getCsrfToken();

        if (!csrfToken) {
            closeDeleteModal();
            showToast("Security token not found. Please refresh the page.", "error");
            return;
        }

        deleteModalConfirm.disabled = true;

        try {
            const response = await fetch(
                "/api/tasks/" + task.id + "/delete/",
                {
                    method: "POST",
                    headers: {
                        "X-CSRFToken": csrfToken
                    }
                }
            );

            const data = await readResponse(response);

            if (!response.ok) {
                showToast(data.error || "Could not delete the task.", "error");
                return;
            }

            tasks = tasks.filter(function (item) {
                return item.id !== task.id;
            });

            closeDeleteModal();
            renderTasks();
            showToast("Task deleted successfully.");
        } catch (error) {
            console.error("Error deleting task:", error);
            showToast("Could not connect to Django. Check the server.", "error");
        } finally {
            deleteModalConfirm.disabled = false;
        }
    });
}

// Close an open modal with Escape.
document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") {
        return;
    }

    if (editModal && editModal.classList.contains("is-open")) {
        closeEditModal();
    } else if (deleteModal && deleteModal.classList.contains("is-open")) {
        closeDeleteModal();
    }
});

function formatDate(value) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Saved task";
    }

    return "Added " + date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric"
    });
}

function displayEmptyState() {
    const emptyState = createElement("div", "empty-state");
    const icon = createElement("div", "empty-icon", "✳");

    const heading = createElement(
        "h3",
        "",
        "A little room for progress"
    );

    const message = createElement(
        "p",
        "",
        "Your task list is empty for now. Add one small thing you'd like to accomplish."
    );

    const addButton = createButton(
        "Create your first task →",
        "",
        "Create your first task",
        function () {
            titleInput.focus();
            titleInput.scrollIntoView({
                behavior: "smooth",
                block: "center"
            });
        }
    );

    emptyState.append(icon, heading, message, addButton);
    tasksContainer.appendChild(emptyState);
}

function renderTasks() {
    tasksContainer.replaceChildren();

    if (tasks.length === 0) {
        displayEmptyState();
    } else {
        tasks.forEach(function (task, index) {
            displayTask(task, index);
        });
    }

    updateStatistics();
}

// Create a task using the existing Django API.
form.addEventListener("submit", async function (event) {
    event.preventDefault();

    const title = titleInput.value.trim();
    const description = descriptionInput.value.trim();
    const priority = priorityInput.value;
    const dueDate = dueDateInput ? dueDateInput.value : "";

    if (!title) {
        titleInput.focus();
        showToast("Please enter a task title.", "error");
        return;
    }

    if (dueDate && dueDate < getLocalToday()) {
        showToast("Due date cannot be in the past.", "error");
        dueDateInput.focus();
        return;
    }

    const csrfToken = getCsrfToken();

    if (!csrfToken) {
        showToast("Security token not found. Please refresh the page.", "error");
        return;
    }

    const submitButton = form.querySelector('[type="submit"]');

    if (submitButton) {
        submitButton.disabled = true;
    }

    try {
        const response = await fetch("/api/tasks/", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-CSRFToken": csrfToken
            },
            body: JSON.stringify({
                title: title,
                description: description,
                priority: priority,
                dueDate: dueDate || null
            })
        });

        const data = await readResponse(response);

        if (!response.ok) {
            showToast(data.error || "Could not save the task.", "error");
            return;
        }

        tasks.unshift(data);
        renderTasks();

        form.reset();
        setMinimumDueDate();
        titleInput.focus();

        showToast("Task created successfully.");
    } catch (error) {
        console.error("Error saving task:", error);
        showToast("Could not connect to Django. Check the server.", "error");
    } finally {
        if (submitButton) {
            submitButton.disabled = false;
        }
    }
});

loadTasks();
