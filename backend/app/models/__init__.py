from datetime import datetime, timezone
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


class Vision(db.Model):
    __tablename__ = "visions"
    id = db.Column(db.Integer, primary_key=True)
    content = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    areas = db.relationship("Area", backref="vision", lazy=True)

    def to_dict(self):
        return {"id": self.id, "content": self.content}


class Area(db.Model):
    __tablename__ = "areas"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(50), nullable=False, unique=True)
    vision_id = db.Column(db.Integer, db.ForeignKey("visions.id"))
    sort_order = db.Column(db.Integer, default=0)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    projects = db.relationship("Project", backref="area", lazy=True)

    def to_dict(self):
        return {"id": self.id, "name": self.name}


class Project(db.Model):
    __tablename__ = "projects"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    area_id = db.Column(db.Integer, db.ForeignKey("areas.id"), nullable=False)
    status = db.Column(db.String(20), nullable=False, default="active")
    completion_standard = db.Column(db.Text)
    completed_at = db.Column(db.DateTime)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    task_projects = db.relationship("TaskProject", backref="project", lazy=True)
    completions = db.relationship("Completion", backref="project", lazy=True)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "area": self.area.to_dict(),
            "status": self.status,
        }


# Many-to-many: task <-> project
class TaskProject(db.Model):
    __tablename__ = "task_projects"
    id = db.Column(db.Integer, primary_key=True)
    task_id = db.Column(db.Integer, db.ForeignKey("tasks.id"), nullable=False)
    project_id = db.Column(db.Integer, db.ForeignKey("projects.id"), nullable=False)
    __table_args__ = (db.UniqueConstraint("task_id", "project_id"),)


class TaskDependency(db.Model):
    __tablename__ = "task_dependencies"
    id = db.Column(db.Integer, primary_key=True)
    task_id = db.Column(db.Integer, db.ForeignKey("tasks.id"), nullable=False)
    depends_on_task_id = db.Column(db.Integer, db.ForeignKey("tasks.id"), nullable=False)
    __table_args__ = (db.UniqueConstraint("task_id", "depends_on_task_id"),)


class Task(db.Model):
    __tablename__ = "tasks"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    short_name = db.Column(db.String(10))  # 2-4字简称，用于星图显示
    type = db.Column(db.String(20), nullable=False, default="one_time")
    area_id = db.Column(db.Integer, db.ForeignKey("areas.id"))
    status = db.Column(db.String(20), nullable=False, default="pending")
    outcome = db.Column(db.Text)
    tag_energy = db.Column(db.String(10))
    tag_type = db.Column(db.String(10))
    tag_scene = db.Column(db.String(10))
    completion_count = db.Column(db.Integer, default=0)
    completed_at = db.Column(db.DateTime)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    task_projects = db.relationship("TaskProject", backref="task", lazy=True)
    completions = db.relationship(
        "Completion",
        backref="task",
        lazy=True,
        foreign_keys="Completion.task_id",
    )
    # Dependencies where this task depends on others
    dependencies = db.relationship(
        "TaskDependency",
        foreign_keys=[TaskDependency.task_id],
        backref="task",
        lazy=True,
    )
    # Tasks that depend on this task
    dependents = db.relationship(
        "TaskDependency",
        foreign_keys=[TaskDependency.depends_on_task_id],
        backref="prerequisite",
        lazy=True,
    )

    def to_dict(self):
        projects = [tp.project.to_dict() for tp in self.task_projects]
        area = None
        if self.area_id:
            area_obj = db.session.get(Area, self.area_id)
            area = area_obj.to_dict() if area_obj else None
        elif projects:
            area = projects[0].get("area")

        return {
            "id": self.id,
            "name": self.name,
            "short_name": self.short_name or self.name[:4],
            "type": self.type,
            "status": self.status,
            "projects": projects,
            "area": area,
            "tags": {
                "energy": self.tag_energy,
                "type": self.tag_type,
                "scene": self.tag_scene,
            },
            "completion_count": self.completion_count,
        }


class Completion(db.Model):
    __tablename__ = "completions"
    id = db.Column(db.Integer, primary_key=True)
    task_id = db.Column(db.Integer, db.ForeignKey("tasks.id"))
    project_id = db.Column(db.Integer, db.ForeignKey("projects.id"))
    completed_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
