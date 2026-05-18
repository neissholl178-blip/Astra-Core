from flask import Blueprint, jsonify
from sqlalchemy import func
from app.models import db, Task, Project, Area, Completion, TaskProject

stars_bp = Blueprint("stars", __name__)


@stars_bp.route("/api/stars", methods=["GET"])
def stars():
    """Get all completed one-time tasks and completed projects."""
    # Completed one-time tasks
    completed_tasks = Task.query.filter_by(type="one_time", status="completed").all()
    tasks_data = []
    for t in completed_tasks:
        d = t.to_dict()
        d["completed_at"] = t.completed_at.isoformat() if t.completed_at else None
        tasks_data.append(d)

    # Completed projects
    completed_projects = Project.query.filter_by(status="completed").all()
    projects_data = []
    for p in completed_projects:
        d = p.to_dict()
        d["completed_at"] = p.completed_at.isoformat() if p.completed_at else None
        count = Completion.query.filter_by(project_id=p.id).count()
        d["completion_count"] = count
        projects_data.append(d)

    # Also include recurring task completions as stars
    recurring_completions = (
        db.session.query(
            Task.id,
            Task.name,
            Task.short_name,
            Task.completion_count,
        )
        .filter(Task.type == "recurring", Task.completion_count > 0)
        .all()
    )
    recurring_data = []
    for r in recurring_completions:
        # Get area info
        tp = TaskProject.query.filter_by(task_id=r.id).first()
        area_name = None
        project_name = None
        if tp:
            proj = db.session.get(Project, tp.project_id)
            if proj:
                project_name = proj.name
                area = db.session.get(Area, proj.area_id)
                if area:
                    area_name = area.name

        recurring_data.append({
            "id": r.id,
            "name": r.name,
            "short_name": r.short_name or r.name[:4],
            "type": "recurring",
            "completion_count": r.completion_count,
            "area": {"name": area_name} if area_name else None,
            "project": project_name,
        })

    return jsonify({
        "completed_tasks": tasks_data,
        "completed_projects": projects_data,
        "recurring_stars": recurring_data,
        "total_stars": (
            len(tasks_data)
            + sum(r["completion_count"] for r in recurring_data)
            + sum(p["completion_count"] for p in projects_data)
        ),
    })


@stars_bp.route("/api/stars/stats", methods=["GET"])
def stars_stats():
    """Statistics: total, by area, by time."""
    # Total completions
    total = Completion.query.count()

    # By area
    area_stats = []
    areas = Area.query.order_by(Area.sort_order).all()
    for area in areas:
        projects = Project.query.filter_by(area_id=area.id).all()
        area_count = 0
        for p in projects:
            area_count += Completion.query.filter_by(project_id=p.id).count()
        # Also count completions from tasks directly under this area
        direct_tasks = Task.query.filter_by(area_id=area.id).all()
        for t in direct_tasks:
            area_count += Completion.query.filter_by(task_id=t.id).count()

        area_stats.append({
            "area": area.name,
            "count": area_count,
        })

    # Recent completions (last 30)
    recent = (
        Completion.query
        .order_by(Completion.completed_at.desc())
        .limit(30)
        .all()
    )
    recent_data = []
    for c in recent:
        task_name = None
        if c.task_id:
            task = db.session.get(Task, c.task_id)
            if task:
                task_name = task.name
        recent_data.append({
            "id": c.id,
            "task_name": task_name,
            "completed_at": c.completed_at.isoformat() if c.completed_at else None,
        })

    return jsonify({
        "total": total,
        "by_area": area_stats,
        "recent": recent_data,
    })
