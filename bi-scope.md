# BI Scope For The Resort Reservation System

This project is one operational system, not a full enterprise BI platform.  
Because of that, the app should keep only the concepts that directly support reservations, operations, and management reporting.

## Keep In Scope

### Topic 1 – Introduction to Business Intelligence
- Introduction to Business Intelligence
- Business Intelligence Framework
- BI Architecture
- Strategic Value of BI
- Data-Driven Decision Making

### Topic 2 – Data Warehousing Fundamentals
- Data Warehouse Concepts: only as a future reporting layer
- Operational Databases vs Data Warehouses: useful to explain why the app database is not the same as analytics storage

### Topic 3 – Dimensional Modeling
- Facts and Dimensions
- Fact Tables
- Dimension Tables
- Star Schema

### Topic 4 – ETL Processes
- Data Sources
- Data Integration
- Data Cleansing
- Data Transformation
- Data Loading
- Data Quality
- ETL Best Practices

### Topic 5 – OLAP and Analytical Processing
- OLAP Concepts: conceptual only
- Measures and Dimensions
- Roll-up
- Drill-down
- Slice
- Dice
- Pivot Analysis

### Topic 6 – Business Intelligence Reporting
- Reports
- Dashboards
- KPIs
- Scorecards
- Data Visualization Principles
- Storytelling with Data

### Topic 8 – Governance, Security, and Emerging Trends
- Data Governance
- Data Privacy
- Security
- Ethics in Analytics
- Cloud Data Warehousing: future-ready because the stack is cloud-based

## Cross Out For This System

These are unnecessary or too advanced for the current single-system reservation app:

- Evolution of Decision Support Systems
- Characteristics of Data Warehouses: only partly relevant, not a build priority
- Data Marts
- Enterprise Data Warehouse
- Snowflake Schema
- Galaxy Schema
- Slowly Changing Dimensions
- OLAP Cubes
- Classification
- Clustering
- Association Rules
- Prediction
- Introduction to Machine Learning in BI
- Big Data
- AI in Business Intelligence
- Self-Service BI

## Why These Are Crossed Out

- The app is mainly transactional: guests reserve rooms and admins manage bookings.
- The built-in BI requirement is operational analytics, not advanced data science.
- Room types, reservations, revenue, occupancy, and status counts can be handled with simple reporting and KPI dashboards.
- A star-schema-style analytics model can be added later if the business wants separate reporting storage.

## Recommended MVP Analytics

- Total reservations
- Pending reservations
- Confirmed reservations
- Checked-in guests
- Revenue snapshot
- Top booked room type
- Occupancy by date range

## Account Types

- `customer`: required
- `admin`: required
- `staff`: not required in v1

Add `staff` only if the resort later needs limited back-office users who should not have full admin access.
