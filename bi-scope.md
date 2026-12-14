# BI Scope For The KnT Resort Reservation System

This project is **one operational system** (Next.js + Supabase Postgres + Vercel), not a multi-source enterprise BI warehouse.  
Per `prompt.txt`, we keep only the Business Intelligence concepts that directly support resort reservations, front-desk operations, and management decision-making, and cross out unnecessary concepts such as ETL pipelines, cube servers, and machine learning.

---

## Account Types Decision

- **`customer` (required)**: Registers online, checks live room availability, submits reservation requests, views booking history & status updates, updates contact profile, and cancels eligible bookings.
- **`admin` (required)**: Reviews & confirms requests, checks guests in/out, manages payment status, edits room pricing/inventory, and uses the Operations & BI Reporting console.
- **`staff` (not needed in v1)**: A single boutique resort with one unified system does not need a third back-office role. Adding `staff` later is straightforward via the `public.app_role` enum if the resort separates front-desk clerks from managers.

---

## Keep In Scope (Implemented in This System)

### Topic 1 – Introduction to Business Intelligence
- **Introduction to BI & BI Framework**: Operational data captured during booking flows directly into management KPIs.
- **BI Architecture**: Single-system operational BI stack (`Next.js Server Actions` -> `Supabase PostgreSQL + RLS` -> `SQL Reporting Views` -> `Admin BI Console`).
- **Strategic Value of BI & Data-Driven Decision Making**: Using occupancy, ADR, RevPAR, and room-type demand to adjust rates and manage capacity.

### Topic 2 – Data Warehousing Fundamentals (Architectural Context)
- **Operational Databases vs Data Warehouses**: The app uses an OLTP database (`reservations`, `room_types`, `profiles`, `reservation_activity`) rather than a separate OLAP warehouse, avoiding duplicate storage.
- **Data Warehouse Concepts**: Referenced only as a future reporting layer if multi-property historical archiving is ever needed.

### Topic 3 – Dimensional Modeling (Logical Star Schema)
- **Facts and Dimensions / Fact Tables / Dimension Tables / Star Schema**: Implemented logically via `public.bi_reservation_facts` (`security_invoker = true` view):
  - **Fact**: Reservations (`total_amount`, `nights`, `guest_count`, `adr_per_night`, booking count)
  - **Dimensions**: `room_types` (room category, rate, inventory), `calendar` (`check_in_month`, `check_in_year`), `status` (`reservation_status`, `payment_status`), and `customer` (`profiles`)

### Topic 5 – OLAP and Analytical Processing (Interactive Query Analysis)
- **Measures and Dimensions**: Revenue, room-nights, bookings, ADR, and RevPAR sliced across room type, status, and date dimensions.
- **Roll-up**: Aggregating daily bookings into monthly and 6-month totals.
- **Drill-down**: Drilling from summary metrics or room types down to filtered reservation queues.
- **Slice & Dice**: Interactive filtering by date range, room type, and reservation status in `/protected/reports`.
- **Pivot Analysis**: Cross-tab matrix of **Room Type × Status** (bookings, nights, and revenue with totals).

### Topic 6 – Business Intelligence Reporting (Core BI Module)
- **Reports & Dashboards**: Admin Operations Scorecard at `/protected/reports` with CSV export.
- **KPIs & Scorecards**: Confirmed & Stayed Revenue, ADR, RevPAR, Occupancy %, Top Booked Room Type, Pending Queue, and Cancellation Rate.
- **Data Visualization Principles & Storytelling with Data**: Clean proportion bars, 6-month trend charts, and plain-English management insights summarizing revenue drivers and pending actions.

### Topic 8 – Governance, Security, and Emerging Trends
- **Data Governance**: Clear `customer` vs `admin` ownership and automatic/logged audit trail in `reservation_activity`.
- **Data Privacy & Security**: Row-Level Security (RLS) on every table, `security_invoker = true` views, server-side role & price enforcement, and trigger guards against privilege escalation.
- **Ethics in Analytics**: Guests only see their own bookings; reporting exposes aggregate resort performance without third-party tracking.
- **Cloud Data Warehousing (Cloud-Native Readiness)**: Hosted natively on cloud infrastructure (Supabase Postgres + Vercel).

---

## Crossed Out For This System (Out of Scope)

These concepts are unnecessary for a single-system resort reservation app:

- **Topic 1**: Evolution of Decision Support Systems (historical theory only)
- **Topic 2**: Characteristics of Data Warehouses, Data Marts, Enterprise Data Warehouse
- **Topic 3**: Snowflake Schema, Galaxy Schema, Slowly Changing Dimensions (SCD)
- **Topic 4 – ETL Processes (Crossed Out)**:
  - Data Sources, Data Integration, Data Cleansing, Data Transformation, Data Loading, ETL Best Practices
  - *Why*: We only have **one system** and one Supabase Postgres database—there are no external systems to extract from or load between. *Data Quality* is handled directly at entry via form validation, PostgreSQL `CHECK` constraints, foreign keys, and enums.
- **Topic 5**: OLAP Cubes (dedicated MOLAP cube server is overkill; SQL aggregations + interactive filters cover analytical needs)
- **Topic 7 – Data Mining Fundamentals (Crossed Out)**:
  - Data Mining Process, Classification, Clustering, Association Rules, Prediction, Machine Learning in BI
- **Topic 8**: Big Data, AI in Business Intelligence, Self-Service BI
