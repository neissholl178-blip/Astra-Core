"""Initial seed data for Astra Core — matches PRD v1 exactly."""
from app.models import db, Vision, Area, Project, Task, TaskProject, TaskDependency


def seed():
    """Populate database with initial data from PRD."""
    if Vision.query.first():
        return

    # ═══ Vision ═══
    vision = Vision(content="经济稳定，有自己的作品和系统，跟对的人在一起，不紧不慢地过日子")
    db.session.add(vision)
    db.session.flush()

    # ═══ Areas ═══
    area_defs = [
        ("职业与收入", 1), ("创造与作品", 2), ("关系", 3), ("自我", 4), ("生活", 5),
    ]
    areas = {}
    for name, order in area_defs:
        a = Area(name=name, vision_id=vision.id, sort_order=order)
        db.session.add(a)
        db.session.flush()
        areas[name] = a

    # ═══ Projects ═══
    proj_defs = [
        ("6月底拿offer", "职业与收入", "active"),
        ("Astra Core", "创造与作品", "in_progress"),
        ("学摄影", "创造与作品", "active"),
        ("数字油画", "创造与作品", "active"),
        ("读《被讨厌的勇气》", "自我", "active"),
        ("读《非暴力沟通》", "关系", "active"),
        ("读《幸福的婚姻》", "关系", "active"),
        ("日常生活", "生活", "active"),
        # Frozen
        ("苏州整租一居室", "职业与收入", "frozen"),
        ("年底前买车", "职业与收入", "frozen"),
        ("建立攒钱体系", "职业与收入", "frozen"),
        ("探索一年20万", "职业与收入", "frozen"),
        ("交到女朋友", "关系", "frozen"),
        ("去国外旅行", "生活", "frozen"),
        ("减重到65kg", "生活", "frozen"),
        ("戒烟", "生活", "frozen"),
    ]
    projects = {}
    for name, area_name, status in proj_defs:
        p = Project(name=name, area_id=areas[area_name].id, status=status)
        db.session.add(p)
        db.session.flush()
        projects[name] = p

    # ═══ Helper ═══
    def add_task(name, project_names=None, area_name=None, task_type="one_time",
                 short_name=None, **kwargs):
        t = Task(
            name=name, type=task_type,
            short_name=short_name or name[:4],
            area_id=areas[area_name].id if area_name else None,
            **kwargs,
        )
        db.session.add(t)
        db.session.flush()
        if project_names:
            for pn in project_names:
                db.session.add(TaskProject(task_id=t.id, project_id=projects[pn].id))
        return t

    def chain(*tasks):
        for i in range(1, len(tasks)):
            db.session.add(TaskDependency(task_id=tasks[i].id, depends_on_task_id=tasks[i-1].id))

    # ═══════════════════════════════════════════
    # 职业与收入 / 6月底拿offer
    # ═══════════════════════════════════════════
    t_resume = add_task("写一版针对实施顾问岗位的简历", ["6月底拿offer"],
                        short_name="写简历", tag_energy="heavy", tag_type="create", tag_scene="computer")
    t_apply = add_task("投简历", ["6月底拿offer"], task_type="recurring",
                       short_name="投简历", tag_energy="heavy", tag_type="hands_on", tag_scene="computer")
    chain(t_resume, t_apply)

    t_intro = add_task("写1分钟和3分钟自我介绍稿", ["6月底拿offer"],
                       short_name="自我介绍", tag_energy="heavy", tag_type="create", tag_scene="computer")
    t_practice = add_task("录音练习自我介绍", ["6月底拿offer"],
                          short_name="练介绍", tag_energy="light", tag_type="hands_on", tag_scene="anytime")
    chain(t_intro, t_practice)

    t_qa = add_task("整理通用面试问答", ["6月底拿offer"],
                    short_name="面试问答", tag_energy="heavy", tag_type="learn", tag_scene="computer")
    t_scenario = add_task("整理实施顾问情景题", ["6月底拿offer"],
                          short_name="情景题", tag_energy="heavy", tag_type="learn", tag_scene="computer")
    t_mock = add_task("做一次完整模拟面试", ["6月底拿offer"],
                      short_name="模拟面试", tag_energy="heavy", tag_type="hands_on", tag_scene="computer")
    db.session.add(TaskDependency(task_id=t_mock.id, depends_on_task_id=t_qa.id))
    db.session.add(TaskDependency(task_id=t_mock.id, depends_on_task_id=t_scenario.id))

    # SQL chain
    t_sql1 = add_task("SQL: SELECT/WHERE/ORDER BY + 练习", ["6月底拿offer"],
                      short_name="SQL基础", tag_energy="heavy", tag_type="learn", tag_scene="computer")
    t_sql2 = add_task("SQL: JOIN + 练习", ["6月底拿offer"],
                      short_name="SQL连接", tag_energy="heavy", tag_type="learn", tag_scene="computer")
    t_sql3 = add_task("SQL: GROUP BY/HAVING/聚合函数 + 练习", ["6月底拿offer"],
                      short_name="SQL聚合", tag_energy="heavy", tag_type="learn", tag_scene="computer")
    t_sql4 = add_task("SQL: 子查询 + 综合练习", ["6月底拿offer"],
                      short_name="SQL综合", tag_energy="heavy", tag_type="learn", tag_scene="computer")
    chain(t_sql1, t_sql2, t_sql3, t_sql4)

    # Python chain
    t_py1 = add_task("Python: 基础语法", ["6月底拿offer"],
                     short_name="Py基础", tag_energy="heavy", tag_type="learn", tag_scene="computer")
    t_py2 = add_task("Python: 函数和文件读写", ["6月底拿offer"],
                     short_name="Py函数", tag_energy="heavy", tag_type="learn", tag_scene="computer")
    t_py3 = add_task("Python: pandas基础", ["6月底拿offer"],
                     short_name="Pandas", tag_energy="heavy", tag_type="learn", tag_scene="computer")
    chain(t_py1, t_py2, t_py3)

    # Linux (independent)
    add_task("Linux: 文件目录操作", ["6月底拿offer"],
             short_name="Linux文件", tag_energy="heavy", tag_type="learn", tag_scene="computer")
    add_task("Linux: 权限和进程管理", ["6月底拿offer"],
             short_name="Linux权限", tag_energy="heavy", tag_type="learn", tag_scene="computer")
    add_task("Linux: vim + 网络命令", ["6月底拿offer"],
             short_name="Vim网络", tag_energy="heavy", tag_type="learn", tag_scene="computer")

    # ═══════════════════════════════════════════
    # 创造与作品
    # ═══════════════════════════════════════════
    t_photo1 = add_task("系统复习摄影理论", ["学摄影"],
                        short_name="摄影理论", tag_energy="light", tag_type="learn", tag_scene="computer")
    t_photo2 = add_task("买相机", ["学摄影"],
                        short_name="买相机", tag_energy="light", tag_type="hands_on", tag_scene="outdoor")
    t_photo3 = add_task("拍一组练习照片并修图", ["学摄影"],
                        short_name="拍练习", tag_energy="light", tag_type="hands_on", tag_scene="outdoor")
    t_photo4 = add_task("拍一组满意的成片", ["学摄影"], task_type="recurring",
                        short_name="拍成片", tag_energy="light", tag_type="create", tag_scene="outdoor")
    chain(t_photo1, t_photo2, t_photo3, t_photo4)

    add_task("画一幅数字油画", ["数字油画"], task_type="recurring",
             short_name="画油画", tag_energy="light", tag_type="create", tag_scene="anytime")

    add_task("建立提示词库", area_name="创造与作品",
             short_name="提示词库", tag_energy="heavy", tag_type="create", tag_scene="computer")

    # ═══════════════════════════════════════════
    # 关系 / 读书
    # ═══════════════════════════════════════════
    nvc_tasks = []
    for i in range(1, 14):
        t = add_task(f"读《非暴力沟通》第{i}章", ["读《非暴力沟通》"],
                     short_name=f"非暴力{i}", tag_energy="light", tag_type="learn", tag_scene="anytime")
        nvc_tasks.append(t)
    chain(*nvc_tasks)

    marriage_tasks = []
    for i in range(1, 13):
        t = add_task(f"读《幸福的婚姻》第{i}章", ["读《幸福的婚姻》"],
                     short_name=f"婚姻{i}", tag_energy="light", tag_type="learn", tag_scene="anytime")
        marriage_tasks.append(t)
    chain(*marriage_tasks)

    # ═══════════════════════════════════════════
    # 自我
    # ═══════════════════════════════════════════
    courage_tasks = []
    nights = ["第一夜", "第二夜", "第三夜", "第四夜", "第五夜"]
    for i, night in enumerate(nights, 1):
        t = add_task(f"读《被讨厌的勇气》{night}", ["读《被讨厌的勇气》"],
                     short_name=f"勇气{i}", tag_energy="light", tag_type="learn", tag_scene="anytime")
        courage_tasks.append(t)
    chain(*courage_tasks)

    add_task("建立个人准则体系", area_name="自我",
             short_name="准则体系", outcome="一份准则清单",
             tag_energy="heavy", tag_type="create", tag_scene="computer")
    add_task("找到适合自己的放松方式", area_name="自我",
             short_name="放松方式", tag_energy="light", tag_type="hands_on", tag_scene="anytime")

    # ═══════════════════════════════════════════
    # 生活 / 日常生活
    # ═══════════════════════════════════════════
    add_task("做一顿饭", ["日常生活"], task_type="recurring",
             short_name="做饭", tag_energy="light", tag_type="hands_on", tag_scene="anytime")
    add_task("运动一次", ["日常生活"], task_type="recurring",
             short_name="运动", tag_energy="light", tag_type="hands_on", tag_scene="outdoor")
    add_task("24点前睡觉", ["日常生活"], task_type="recurring",
             short_name="早睡", tag_energy="light", tag_type="hands_on", tag_scene="anytime")
    add_task("出门15分钟", ["日常生活"], task_type="recurring",
             short_name="出门", tag_energy="light", tag_type="hands_on", tag_scene="outdoor")
    add_task("吃一顿好吃的", ["日常生活"], task_type="recurring",
             short_name="好吃的", tag_energy="light", tag_type="hands_on", tag_scene="outdoor")

    db.session.commit()
    print(f"Seeded: 1 vision, {len(areas)} areas, {len(projects)} projects.")
