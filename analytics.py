"""
MindMate Academic, Well-being, Attendance & Monthly Analytics Engine.
100% database-driven calculations. Never fabricates scores or percentages.
Non-diagnostic screening and educational support helper.
"""

from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple
from logic import evaluate_learning_gaps, evaluate_support_level, DISCLAIMER_TEXT


def classify_academic_status(avg_pct: Optional[float]) -> Tuple[str, str]:
    """Classifies academic average percentage into status label and badge CSS class."""
    if avg_pct is None:
        return "No data", "badge-neutral"
    if avg_pct >= 90.0:
        return "Excellent", "badge-green"
    if avg_pct >= 70.0:
        return "Good", "badge-blue"
    if avg_pct >= 50.0:
        return "Average", "badge-amber"
    return "Needs Attention", "badge-coral"


def score_to_wellbeing_pct(score: Optional[float]) -> Optional[int]:
    """Converts a 1.0-5.0 check-in score into a 0-100% well-being progress index."""
    if score is None:
        return None
    pct = round((float(score) / 5.0) * 100.0)
    return max(0, min(100, pct))


def classify_wellbeing_progress(
    latest_score: Optional[float],
    latest_indicator: Optional[str] = None
) -> Tuple[str, str, str]:
    """
    Maps real check-in score / indicator to supportive category, badge class, and ring color.
    Returns (category, badge_class, ring_color_key).
    Categories: 'Positive', 'Moderate', 'Needs Support', or 'Not enough data'.
    """
    if latest_score is None and not latest_indicator:
        return "Not enough data", "badge-neutral", "neutral"

    if latest_indicator:
        ind = latest_indicator.strip()
        if ind == "Doing Well":
            return "Positive", "badge-green", "green"
        if ind == "Moderate Concern":
            return "Moderate", "badge-blue", "blue"
        if ind == "Needs Attention":
            return "Needs Support", "badge-orange", "orange"

    if latest_score is None:
        return "Not enough data", "badge-neutral", "neutral"
    if latest_score >= 3.7:
        return "Positive", "badge-green", "green"
    if latest_score >= 3.0:
        return "Moderate", "badge-blue", "blue"
    return "Needs Support", "badge-orange", "orange"


def _month_label(ym: str) -> str:
    """Formats YYYY-MM into 'Aug 2026' or 'Aug' if valid."""
    try:
        dt = datetime.strptime(ym + "-01", "%Y-%m-%d")
        return dt.strftime("%b %Y")
    except Exception:
        return ym


def compute_student_academic_summary(
    assessments: List[Dict[str, Any]],
    attendance_rows: List[Dict[str, Any]],
    remarks: List[Dict[str, Any]]
) -> Dict[str, Any]:
    """Builds complete Academic Profile metrics for a single student from DB rows."""
    valid_marks = [
        a for a in assessments
        if a.get("max_score") and float(a["max_score"]) > 0
    ]
    pcts = [round((float(a["score"]) / float(a["max_score"])) * 100.0, 1) for a in valid_marks]
    overall_avg = round(sum(pcts) / len(pcts), 1) if pcts else None
    status_label, badge_class = classify_academic_status(overall_avg)

    # Subject-wise breakdown
    by_subject: Dict[str, List[float]] = {}
    for a, pct in zip(valid_marks, pcts):
        by_subject.setdefault(a["subject"], []).append(pct)
    subject_averages = [
        {
            "subject": subj,
            "average_pct": round(sum(vals) / len(vals), 1),
            "count": len(vals),
            "latest_pct": vals[-1]
        }
        for subj, vals in sorted(by_subject.items())
    ]

    # Previous vs Current semester comparison
    semesters_seen: List[str] = []
    by_semester: Dict[str, List[float]] = {}
    for a, pct in zip(valid_marks, pcts):
        sem = (a.get("semester") or "Current").strip() or "Current"
        if sem not in by_semester:
            semesters_seen.append(sem)
            by_semester[sem] = []
        by_semester[sem].append(pct)

    current_sem_avg = None
    previous_sem_avg = None
    semester_delta = None
    if len(semesters_seen) >= 2:
        prev_sem = semesters_seen[-2]
        curr_sem = semesters_seen[-1]
        previous_sem_avg = round(sum(by_semester[prev_sem]) / len(by_semester[prev_sem]), 1)
        current_sem_avg = round(sum(by_semester[curr_sem]) / len(by_semester[curr_sem]), 1)
        semester_delta = round(current_sem_avg - previous_sem_avg, 1)
    elif len(pcts) >= 2:
        # Compare latest vs prior assessments if only one semester exists
        previous_sem_avg = round(sum(pcts[:-1]) / len(pcts[:-1]), 1)
        current_sem_avg = pcts[-1]
        semester_delta = round(current_sem_avg - previous_sem_avg, 1)
    elif len(pcts) == 1:
        current_sem_avg = pcts[0]

    # Attendance calculation
    total_att = len(attendance_rows)
    present_att = sum(1 for r in attendance_rows if r.get("status") == "present")
    attendance_pct = round((present_att / total_att) * 100.0, 1) if total_att > 0 else None

    return {
        "overall_avg": overall_avg,
        "academic_status": status_label,
        "badge_class": badge_class,
        "assessments_count": len(valid_marks),
        "subject_averages": subject_averages,
        "previous_semester_avg": previous_sem_avg,
        "current_semester_avg": current_sem_avg,
        "semester_delta": semester_delta,
        "semesters": [
            {"semester": s, "avg_pct": round(sum(v) / len(v), 1), "count": len(v)}
            for s, v in by_semester.items()
        ],
        "attendance_pct": attendance_pct,
        "attendance_present": present_att,
        "attendance_total": total_att,
        "attendance_records": attendance_rows,
        "academic_remarks": [r for r in remarks if r.get("remark_type") == "academic"],
        "learning_gaps": evaluate_learning_gaps(assessments),
    }


def compute_student_wellbeing_summary(
    checkins: List[Dict[str, Any]],
    support_info: Dict[str, Any],
    recommendations: List[Dict[str, Any]],
    observations: List[Dict[str, Any]]
) -> Dict[str, Any]:
    """Builds complete Mental Well-being Profile metrics for a single student from DB rows."""
    if not checkins:
        return {
            "has_data": False,
            "wellbeing_pct": None,
            "wellbeing_status": "Not enough data",
            "badge_class": "badge-neutral",
            "ring_color": "neutral",
            "status_note": "Not enough check-in data yet.",
            "previous_pct": None,
            "current_pct": None,
            "delta_pct": None,
            "monthly_trend": [],
            "checkins_count": 0,
            "support_requirements": recommendations,
            "follow_up_records": observations,
            "disclaimer": DISCLAIMER_TEXT,
        }

    latest = checkins[-1]
    latest_score = latest.get("score")
    latest_ind = latest.get("wellbeing_indicator") or None
    current_pct = score_to_wellbeing_pct(latest_score)
    status_label, badge_class, ring_color = classify_wellbeing_progress(latest_score, latest_ind)

    prev_pct = None
    delta_pct = None
    if len(checkins) >= 2:
        prev_pct = score_to_wellbeing_pct(checkins[-2].get("score"))
        if current_pct is not None and prev_pct is not None:
            delta_pct = current_pct - prev_pct

    # Monthly trend for this student
    by_month: Dict[str, List[float]] = {}
    for c in checkins:
        created = str(c.get("created_at") or "")
        if len(created) >= 7 and c.get("score") is not None:
            ym = created[:7]
            by_month.setdefault(ym, []).append(float(c["score"]))
    monthly_trend = [
        {
            "month": ym,
            "label": _month_label(ym),
            "avg_pct": round((sum(vals) / len(vals)) / 5.0 * 100.0, 1),
            "count": len(vals)
        }
        for ym, vals in sorted(by_month.items())
    ]

    if status_label == "Positive":
        status_note = "Well-being indicators look positive and steady. Keep encouraging healthy habits!"
    elif status_label == "Moderate":
        status_note = "Moderate well-being indicators. Consider a supportive classroom check-in."
    else:
        status_note = "May benefit from extra care and a gentle 1-on-1 conversation."

    return {
        "has_data": True,
        "wellbeing_pct": current_pct,
        "wellbeing_status": status_label,
        "badge_class": badge_class,
        "ring_color": ring_color,
        "status_note": status_note,
        "support_reason": support_info.get("reason", ""),
        "previous_pct": prev_pct,
        "current_pct": current_pct,
        "delta_pct": delta_pct,
        "monthly_trend": monthly_trend,
        "checkins_count": len(checkins),
        "support_requirements": recommendations,
        "follow_up_records": observations,
        "disclaimer": DISCLAIMER_TEXT,
    }


def compute_teacher_analytics(
    conn,
    teacher_user: Dict[str, Any],
    class_filter: str = "",
    semester_filter: str = "",
    month_filter: str = "",
    target_pct: float = 70.0
) -> Dict[str, Any]:
    """
    Computes complete, real database-driven analytics for a teacher's assigned students.
    Supports filtering by class_name, semester, and month (YYYY-MM).
    """
    cursor = conn.cursor()
    assigned_classes = [c.strip() for c in teacher_user.get("assigned_classes", "").split(",") if c.strip()]
    conditions: List[str] = []
    params: List[Any] = []
    if assigned_classes:
        ph = ",".join("?" for _ in assigned_classes)
        conditions.append(f"class_name IN ({ph})")
        params.extend(assigned_classes)
    conditions.append("assigned_teacher_id = ?")
    params.append(teacher_user["id"])
    where = " OR ".join(conditions)

    cursor.execute(f"SELECT * FROM students WHERE is_archived = 0 AND ({where}) ORDER BY class_name ASC, name ASC", params)
    all_assigned_students = [dict(r) for r in cursor.fetchall()]

    available_classes = sorted({s["class_name"] for s in all_assigned_students if s.get("class_name")})

    if class_filter:
        students = [s for s in all_assigned_students if s.get("class_name") == class_filter]
    else:
        students = all_assigned_students

    if not students:
        return {
            "total_students": 0,
            "avg_academic_pct": None,
            "academic_delta_pct": None,
            "avg_wellbeing_pct": None,
            "wellbeing_delta_pct": None,
            "wellbeing_status": "Not enough data",
            "wellbeing_badge": "badge-neutral",
            "wellbeing_ring_color": "neutral",
            "students_requiring_attention_count": 0,
            "open_alerts_count": 0,
            "target_pct": target_pct,
            "academic_distribution": {
                "has_data": False,
                "counts": {"Excellent": 0, "Good": 0, "Average": 0, "Needs Attention": 0},
                "percentages": {"Excellent": 0.0, "Good": 0.0, "Average": 0.0, "Needs Attention": 0.0},
                "previous_avg_pct": None,
                "current_avg_pct": None,
            },
            "subject_performance": [],
            "wellbeing_distribution": {
                "has_data": False,
                "counts": {"Positive": 0, "Moderate": 0, "Needs Support": 0},
                "percentages": {"Positive": 0.0, "Moderate": 0.0, "Needs Support": 0.0},
                "included_count": 0,
                "pending_count": 0,
            },
            "monthly_wellbeing_trend": [],
            "monthly_academic_trend": [],
            "monthly_attendance_trend": [],
            "students_requiring_attention": [],
            "student_summaries": [],
            "activity_history": [],
            "filters": {"classes": available_classes, "semesters": [], "months": []},
            "disclaimer": DISCLAIMER_TEXT,
        }

    student_ids = [s["id"] for s in students]
    s_ph = ",".join("?" for _ in student_ids)

    # Gather available filter options across all assigned students
    all_ids = [s["id"] for s in all_assigned_students]
    all_ph = ",".join("?" for _ in all_ids)
    sem_rows = cursor.execute(
        f"SELECT DISTINCT COALESCE(NULLIF(TRIM(semester), ''), 'Current') AS sem FROM assessments WHERE student_id IN ({all_ph})",
        all_ids
    ).fetchall()
    available_semesters = sorted({r["sem"] for r in sem_rows if r["sem"]})

    month_rows = cursor.execute(
        f"""
        SELECT DISTINCT substr(date, 1, 7) AS ym FROM assessments WHERE student_id IN ({all_ph}) AND length(date) >= 7
        UNION
        SELECT DISTINCT substr(created_at, 1, 7) AS ym FROM checkins WHERE student_id IN ({all_ph}) AND length(created_at) >= 7
        UNION
        SELECT DISTINCT month AS ym FROM attendance WHERE student_id IN ({all_ph}) AND length(month) >= 7
        """,
        all_ids * 3
    ).fetchall()
    available_months = sorted({r["ym"] for r in month_rows if r["ym"]})

    # Query assessments, checkins, attendance, alerts, observations for filtered students
    ass_sql = f"SELECT * FROM assessments WHERE student_id IN ({s_ph})"
    ass_params: List[Any] = list(student_ids)
    if semester_filter:
        ass_sql += " AND COALESCE(NULLIF(TRIM(semester), ''), 'Current') = ?"
        ass_params.append(semester_filter)
    if month_filter:
        ass_sql += " AND substr(date, 1, 7) = ?"
        ass_params.append(month_filter)
    ass_sql += " ORDER BY date ASC, id ASC"
    all_assessments = [dict(r) for r in cursor.execute(ass_sql, ass_params).fetchall()]

    chk_sql = f"SELECT * FROM checkins WHERE student_id IN ({s_ph})"
    chk_params: List[Any] = list(student_ids)
    if month_filter:
        chk_sql += " AND substr(created_at, 1, 7) = ?"
        chk_params.append(month_filter)
    chk_sql += " ORDER BY created_at ASC, id ASC"
    all_checkins = [dict(r) for r in cursor.execute(chk_sql, chk_params).fetchall()]

    att_sql = f"SELECT * FROM attendance WHERE student_id IN ({s_ph})"
    att_params: List[Any] = list(student_ids)
    if semester_filter:
        att_sql += " AND COALESCE(NULLIF(TRIM(semester), ''), 'Current') = ?"
        att_params.append(semester_filter)
    if month_filter:
        att_sql += " AND month = ?"
        att_params.append(month_filter)
    att_sql += " ORDER BY date ASC, id ASC"
    all_attendance = [dict(r) for r in cursor.execute(att_sql, att_params).fetchall()]

    all_alerts = [
        dict(r) for r in cursor.execute(
            f"SELECT * FROM alerts WHERE student_id IN ({s_ph}) AND status IN ('open','acknowledged','snoozed') ORDER BY created_at DESC",
            student_ids
        ).fetchall()
    ]
    all_observations = [
        dict(r) for r in cursor.execute(
            f"""
            SELECT o.*, s.name AS student_name, u.full_name AS teacher_name
            FROM observations o
            JOIN students s ON o.student_id = s.id
            JOIN users u ON o.teacher_id = u.id
            WHERE o.student_id IN ({s_ph})
            ORDER BY o.created_at DESC LIMIT 30
            """,
            student_ids
        ).fetchall()
    ]

    # Group per student
    ass_by_student: Dict[int, List[Dict[str, Any]]] = {}
    for a in all_assessments:
        ass_by_student.setdefault(a["student_id"], []).append(a)
    chk_by_student: Dict[int, List[Dict[str, Any]]] = {}
    for c in all_checkins:
        chk_by_student.setdefault(c["student_id"], []).append(c)
    att_by_student: Dict[int, List[Dict[str, Any]]] = {}
    for at in all_attendance:
        att_by_student.setdefault(at["student_id"], []).append(at)
    alerts_by_student: Dict[int, List[Dict[str, Any]]] = {}
    for al in all_alerts:
        alerts_by_student.setdefault(al["student_id"], []).append(al)

    acad_dist_counts = {"Excellent": 0, "Good": 0, "Average": 0, "Needs Attention": 0}
    wb_dist_counts = {"Positive": 0, "Moderate": 0, "Needs Support": 0}
    student_acad_avgs: List[float] = []
    student_wb_pcts: List[int] = []
    prev_wb_pcts: List[int] = []
    prev_acad_avgs: List[float] = []
    curr_acad_avgs: List[float] = []

    student_summaries: List[Dict[str, Any]] = []
    students_requiring_attention: List[Dict[str, Any]] = []

    for s in students:
        sid = s["id"]
        s_ass = ass_by_student.get(sid, [])
        s_chk = chk_by_student.get(sid, [])
        s_att = att_by_student.get(sid, [])
        s_alerts = alerts_by_student.get(sid, [])

        valid_marks = [a for a in s_ass if a.get("max_score") and float(a["max_score"]) > 0]
        pcts = [round((float(a["score"]) / float(a["max_score"])) * 100.0, 1) for a in valid_marks]
        acad_avg = round(sum(pcts) / len(pcts), 1) if pcts else None
        acad_status, acad_badge = classify_academic_status(acad_avg)
        gaps = evaluate_learning_gaps(s_ass)

        if acad_avg is not None:
            student_acad_avgs.append(acad_avg)
            acad_dist_counts[acad_status] = acad_dist_counts.get(acad_status, 0) + 1
            if len(pcts) >= 2:
                prev_acad_avgs.append(round(sum(pcts[:-1]) / len(pcts[:-1]), 1))
                curr_acad_avgs.append(pcts[-1])

        if s_chk:
            latest_c = s_chk[-1]
            wb_pct = score_to_wellbeing_pct(latest_c.get("score"))
            wb_status, wb_badge, wb_ring = classify_wellbeing_progress(
                latest_c.get("score"),
                latest_c.get("wellbeing_indicator") or None
            )
            if wb_pct is not None:
                student_wb_pcts.append(wb_pct)
            wb_dist_counts[wb_status] = wb_dist_counts.get(wb_status, 0) + 1
            if len(s_chk) >= 2:
                prev_wb = score_to_wellbeing_pct(s_chk[-2].get("score"))
                if prev_wb is not None:
                    prev_wb_pcts.append(prev_wb)
            wb_last_dt = latest_c.get("created_at")
        else:
            wb_pct = None
            wb_status, wb_badge, wb_ring = ("Not enough data", "badge-neutral", "neutral")
            wb_last_dt = None

        att_total = len(s_att)
        att_present = sum(1 for r in s_att if r.get("status") == "present")
        att_pct = round((att_present / att_total) * 100.0, 1) if att_total > 0 else None

        # Determine latest update date across academic, check-in, and attendance
        timestamps = [
            x for x in [
                s_ass[-1].get("date") if s_ass else None,
                wb_last_dt,
                s_att[-1].get("date") if s_att else None,
                s.get("updated_at"),
            ] if x
        ]
        last_updated = max(timestamps) if timestamps else ""

        usn_display = (s.get("usn") or "").strip() or (s.get("roll_number") or "").strip() or "—"
        has_urgent = any(al.get("severity") == "urgent" for al in s_alerts)

        reasons: List[str] = []
        if has_urgent:
            reasons.append("Urgent safeguarding notice")
        if acad_status == "Needs Attention":
            reasons.append(f"Academic average {acad_avg}% (<50%)")
        elif gaps:
            reasons.append(f"Learning gap in {', '.join(g['subject'] for g in gaps)}")
        if wb_status == "Needs Support":
            reasons.append("Well-being indicator: Needs Support")
        elif acad_status == "Average" and wb_status in ("Moderate", "Needs Support"):
            reasons.append(f"Academic {acad_status} & Well-being {wb_status}")
        if s_alerts and not reasons:
            reasons.append("Open classroom alert")

        summary_row = {
            "id": sid,
            "name": s["name"],
            "usn": usn_display,
            "roll_number": s.get("roll_number", ""),
            "class_name": s["class_name"],
            "academic_avg": acad_avg,
            "academic_status": acad_status,
            "academic_badge": acad_badge,
            "wellbeing_pct": wb_pct,
            "wellbeing_status": wb_status,
            "wellbeing_badge": wb_badge,
            "wellbeing_ring": wb_ring,
            "attendance_pct": att_pct,
            "open_alerts_count": len(s_alerts),
            "has_urgent": has_urgent,
            "reasons": reasons,
            "last_updated": last_updated,
        }
        student_summaries.append(summary_row)

        if reasons:
            students_requiring_attention.append(summary_row)

    students_requiring_attention.sort(
        key=lambda x: (
            not x["has_urgent"],
            x["academic_status"] != "Needs Attention",
            x["wellbeing_status"] != "Needs Support",
            x["name"].lower()
        )
    )

    # Class aggregate academic & well-being numbers
    class_acad_avg = round(sum(student_acad_avgs) / len(student_acad_avgs), 1) if student_acad_avgs else None
    acad_delta = (
        round((sum(curr_acad_avgs) / len(curr_acad_avgs)) - (sum(prev_acad_avgs) / len(prev_acad_avgs)), 1)
        if curr_acad_avgs and prev_acad_avgs else None
    )

    acad_total_with_data = sum(acad_dist_counts.values())
    acad_pcts = {
        k: round((v / acad_total_with_data) * 100.0, 1) if acad_total_with_data > 0 else 0.0
        for k, v in acad_dist_counts.items()
    }

    class_wb_avg = round(sum(student_wb_pcts) / len(student_wb_pcts)) if student_wb_pcts else None
    wb_delta = (
        round((sum(student_wb_pcts) / len(student_wb_pcts)) - (sum(prev_wb_pcts) / len(prev_wb_pcts)))
        if student_wb_pcts and prev_wb_pcts else None
    )
    if class_wb_avg is not None:
        class_wb_status, class_wb_badge, class_wb_ring = classify_wellbeing_progress(class_wb_avg / 20.0)
    else:
        class_wb_status, class_wb_badge, class_wb_ring = ("Not enough data", "badge-neutral", "neutral")

    wb_included = sum(wb_dist_counts.values())
    wb_pcts = {
        k: round((v / wb_included) * 100.0, 1) if wb_included > 0 else 0.0
        for k, v in wb_dist_counts.items()
    }

    # Subject-wise performance
    by_subject: Dict[str, List[float]] = {}
    for a in all_assessments:
        if a.get("max_score") and float(a["max_score"]) > 0:
            pct = (float(a["score"]) / float(a["max_score"])) * 100.0
            by_subject.setdefault(a["subject"], []).append(pct)
    subject_performance = [
        {"subject": subj, "avg_pct": round(sum(vals) / len(vals), 1), "count": len(vals)}
        for subj, vals in sorted(by_subject.items())
    ]

    # Monthly Trends (Academic, Well-being, Attendance)
    wb_months: Dict[str, List[float]] = {}
    for c in all_checkins:
        created = str(c.get("created_at") or "")
        if len(created) >= 7 and c.get("score") is not None:
            ym = created[:7]
            wb_months.setdefault(ym, []).append(float(c["score"]) / 5.0 * 100.0)
    monthly_wb_trend = [
        {"month": ym, "label": _month_label(ym), "avg_pct": round(sum(v) / len(v), 1), "count": len(v)}
        for ym, v in sorted(wb_months.items())
    ]

    acad_months: Dict[str, List[float]] = {}
    for a in all_assessments:
        dt_str = str(a.get("date") or "")
        if len(dt_str) >= 7 and a.get("max_score") and float(a["max_score"]) > 0:
            ym = dt_str[:7]
            acad_months.setdefault(ym, []).append(float(a["score"]) / float(a["max_score"]) * 100.0)
    monthly_acad_trend = [
        {"month": ym, "label": _month_label(ym), "avg_pct": round(sum(v) / len(v), 1), "count": len(v)}
        for ym, v in sorted(acad_months.items())
    ]

    att_months: Dict[str, List[int]] = {}
    for at in all_attendance:
        ym = at.get("month") or ""
        if ym:
            att_months.setdefault(ym, []).append(1 if at.get("status") == "present" else 0)
    monthly_att_trend = [
        {"month": ym, "label": _month_label(ym), "attendance_pct": round((sum(v) / len(v)) * 100.0, 1), "count": len(v)}
        for ym, v in sorted(att_months.items())
    ]

    # Combined activity history (observations + recent assessments)
    activity_history: List[Dict[str, Any]] = []
    for o in all_observations[:15]:
        activity_history.append({
            "type": o.get("remark_type") or "wellbeing",
            "student_id": o["student_id"],
            "student_name": o.get("student_name", ""),
            "summary": o.get("observation_text", ""),
            "action": o.get("follow_up_action", ""),
            "status": o.get("status", "new"),
            "timestamp": o.get("created_at", ""),
            "teacher_name": o.get("teacher_name", ""),
        })

    return {
        "total_students": len(students),
        "avg_academic_pct": class_acad_avg,
        "academic_delta_pct": acad_delta,
        "avg_wellbeing_pct": class_wb_avg,
        "wellbeing_delta_pct": wb_delta,
        "wellbeing_status": class_wb_status,
        "wellbeing_badge": class_wb_badge,
        "wellbeing_ring_color": class_wb_ring,
        "students_requiring_attention_count": len(students_requiring_attention),
        "open_alerts_count": len(all_alerts),
        "target_pct": target_pct,
        "academic_distribution": {
            "has_data": acad_total_with_data > 0,
            "counts": acad_dist_counts,
            "percentages": acad_pcts,
            "previous_avg_pct": round(sum(prev_acad_avgs) / len(prev_acad_avgs), 1) if prev_acad_avgs else None,
            "current_avg_pct": round(sum(curr_acad_avgs) / len(curr_acad_avgs), 1) if curr_acad_avgs else class_acad_avg,
        },
        "subject_performance": subject_performance,
        "wellbeing_distribution": {
            "has_data": wb_included > 0,
            "counts": wb_dist_counts,
            "percentages": wb_pcts,
            "included_count": wb_included,
            "pending_count": len(students) - wb_included,
        },
        "monthly_wellbeing_trend": monthly_wb_trend,
        "monthly_academic_trend": monthly_acad_trend,
        "monthly_attendance_trend": monthly_att_trend,
        "students_requiring_attention": students_requiring_attention,
        "student_summaries": student_summaries,
        "activity_history": activity_history,
        "filters": {
            "classes": available_classes,
            "semesters": available_semesters,
            "months": available_months,
        },
        "disclaimer": DISCLAIMER_TEXT,
    }

