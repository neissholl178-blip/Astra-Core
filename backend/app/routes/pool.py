from flask import Blueprint, jsonify
from app.services.pool_service import get_pool_data, complete_task, complete_project

pool_bp = Blueprint("pool", __name__)


@pool_bp.route("/api/pool", methods=["GET"])
def pool():
    data = get_pool_data()
    return jsonify(data)


@pool_bp.route("/api/tasks/<int:task_id>/complete", methods=["POST"])
def task_complete(task_id):
    result, error = complete_task(task_id)
    if error:
        return jsonify({"success": False, "error": error}), 400
    return jsonify({"success": True, **result})


@pool_bp.route("/api/projects/<int:project_id>/complete", methods=["POST"])
def project_complete(project_id):
    result, error = complete_project(project_id)
    if error:
        return jsonify({"success": False, "error": error}), 400
    return jsonify({"success": True, **result})
