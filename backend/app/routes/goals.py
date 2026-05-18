from flask import Blueprint, jsonify, request
from app.models import db, Vision, Area, Project, Task, TaskProject, Completion

goals_bp = Blueprint("goals", __name__)


def _project_completion_count(project_id):
    """Count completions for a project (tasks + direct project completions)."""
    return Completion.query.filter(
        db.or_(
            Completion.project_id == project_id,
            db.and_(
                Completion.task_id.isnot(None),
                Completion.project_id == project_id,
            ),
        )
    ).count()


@goals_bp.route("/api/goals", methods=["GET"])
def goals_tree():
    vision = Vision.query.first()
    areas = Area.query.order_by(Area.sort_order).all()

    tree = {
        "vision": vision.to_dict() if vision else None,
        "areas": [],
    }

    for area in areas:
        projects = Project.query.filter_by(area_id=area.id).all()
        area_total = 0
        proj_list = []

        for proj in projects:
            # Get all tasks for this project
            task_projects = TaskProject.query.filter_by(project_id=proj.id).all()
            tasks_data = []
            proj_count = 0

            for tp in task_projects:
                task = db.session.get(Task, tp.task_id)
                if not task:
                    continue
                t_data = task.to_dict()

                if task.type == "one_time":
                    t_data["done"] = task.status == "completed"
                    if task.status == "completed":
                        proj_count += 1
                else:
                    t_data["done"] = False
                    proj_count += task.completion_count or 0

                tasks_data.append(t_data)

            # Add direct project completions (for in_progress projects)
            direct_count = Completion.query.filter(
                Completion.project_id == proj.id,
                Completion.task_id.is_(None),
            ).count()
            proj_count += direct_count

            area_total += proj_count

            proj_data = proj.to_dict()
            proj_data["completion_count"] = proj_count
            proj_data["tasks"] = tasks_data
            proj_data["total_one_time"] = sum(
                1 for t in tasks_data if t["type"] == "one_time"
            )
            proj_data["done_one_time"] = sum(
                1 for t in tasks_data if t["type"] == "one_time" and t.get("done")
            )
            proj_list.append(proj_data)

        tree["areas"].append(
            {
                "id": area.id,
                "name": area.name,
                "completion_count": area_total,
                "projects": proj_list,
            }
        )

    return jsonify(tree)


@goals_bp.route("/api/projects/<int:project_id>/status", methods=["PATCH"])
def update_project_status(project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({"success": False, "error": "Project not found"}), 404

    data = request.get_json()
    new_status = data.get("status")
    valid = {"active", "in_progress", "frozen", "completed"}
    if new_status not in valid:
        return jsonify({"success": False, "error": f"Invalid status. Must be one of {valid}"}), 400

    project.status = new_status
    db.session.commit()
    return jsonify({"success": True, "project": project.to_dict()})
