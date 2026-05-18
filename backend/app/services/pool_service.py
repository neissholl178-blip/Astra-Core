from datetime import datetime, timezone
from app.models import db, Task, TaskDependency, TaskProject, Project, Completion


def get_unlocked_tasks():
    """Get all tasks that should appear in the pool."""
    # One-time pending tasks + recurring tasks
    candidates = Task.query.filter(
        db.or_(
            db.and_(Task.type == "one_time", Task.status == "pending"),
            Task.type == "recurring",
        )
    ).all()

    unlocked = []
    for task in candidates:
        deps = TaskDependency.query.filter_by(task_id=task.id).all()
        if not deps:
            unlocked.append(task)
            continue
        # Check if all prerequisites are completed
        all_done = all(
            db.session.get(Task, d.depends_on_task_id).status == "completed"
            for d in deps
        )
        if all_done:
            unlocked.append(task)

    return unlocked


def get_pool_data():
    """Assemble full pool page data."""
    tasks = get_unlocked_tasks()
    in_progress = Project.query.filter_by(status="in_progress").all()
    frozen = Project.query.filter_by(status="frozen").all()

    # Count completions for in-progress projects
    in_progress_data = []
    for p in in_progress:
        count = Completion.query.filter_by(project_id=p.id).count()
        d = p.to_dict()
        d["completion_count"] = count
        in_progress_data.append(d)

    return {
        "tasks": [t.to_dict() for t in tasks],
        "in_progress_projects": in_progress_data,
        "frozen_projects": [p.to_dict() for p in frozen],
    }


def complete_task(task_id):
    """Complete a task: update status/count, record completion, check unlocks."""
    task = db.session.get(Task, task_id)
    if not task:
        return None, "Task not found"

    now = datetime.now(timezone.utc)

    if task.type == "one_time":
        if task.status == "completed":
            return None, "Task already completed"
        task.status = "completed"
        task.completed_at = now
    else:
        task.completion_count += 1

    # Record completion
    completion = Completion(task_id=task.id, completed_at=now)
    # Also record against all associated projects
    for tp in task.task_projects:
        proj_completion = Completion(
            task_id=task.id, project_id=tp.project_id, completed_at=now
        )
        db.session.add(proj_completion)

    db.session.add(completion)
    db.session.commit()

    # Find newly unlocked tasks
    unlocked = []
    if task.type == "one_time":
        # Check dependents of this task
        dependents = TaskDependency.query.filter_by(depends_on_task_id=task.id).all()
        for dep in dependents:
            candidate = db.session.get(Task, dep.task_id)
            if candidate and candidate.status == "pending":
                all_deps = TaskDependency.query.filter_by(task_id=candidate.id).all()
                all_done = all(
                    db.session.get(Task, d.depends_on_task_id).status == "completed"
                    for d in all_deps
                )
                if all_done:
                    unlocked.append(candidate.to_dict())

    # Updated project counts
    updated_projects = []
    for tp in task.task_projects:
        proj = db.session.get(Project, tp.project_id)
        count = Completion.query.filter_by(project_id=proj.id).count()
        updated_projects.append({"id": proj.id, "name": proj.name, "new_count": count})

    return {
        "task": task.to_dict(),
        "unlocked_tasks": unlocked,
        "updated_projects": updated_projects,
    }, None


def complete_project(project_id):
    """Record a +1 for an in-progress project."""
    project = db.session.get(Project, project_id)
    if not project:
        return None, "Project not found"
    if project.status != "in_progress":
        return None, "Project is not in_progress"

    now = datetime.now(timezone.utc)
    completion = Completion(project_id=project.id, completed_at=now)
    db.session.add(completion)
    db.session.commit()

    count = Completion.query.filter_by(project_id=project.id).count()
    result = project.to_dict()
    result["completion_count"] = count
    return result, None
