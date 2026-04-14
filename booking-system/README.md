# Organization Seat Booking System
## Design Document & Low-Level Design (LLD)

**Author:** Engineering Team  
**Version:** 1.0  
**Date:** April 2026  
**Status:** Draft

---

## Table of Contents
1. [Problem Statement](#1-problem-statement)
2. [Scope and Goals](#2-scope-and-goals)
3. [Functional Requirements](#3-functional-requirements)
4. [Non-Functional Requirements](#4-non-functional-requirements)
5. [Assumptions and Constraints](#5-assumptions-and-constraints)
6. [System Overview](#6-system-overview)
7. [Data Model (LLD)](#7-data-model-lld)
8. [Business Logic (LLD)](#8-business-logic-lld)
9. [Component Breakdown](#9-component-breakdown)
10. [API Design (LLD)](#10-api-design-lld)
11. [Edge Cases](#11-edge-cases)
12. [Open Questions](#12-open-questions)

---

## 1. Problem Statement

The organization needs a digital way for employees to reserve office seats in advance, instead of a manual or first-come-first-served process. Currently, employees have no guaranteed workspace when they arrive at the office, causing confusion particularly when multiple squads visit on the same day.

The system must enforce complex business constraints:
- A two-week rotating schedule per squad batch
- A designation-based seat ownership rule (floater vs. regular)
- A controlled booking window (advance booking only opens at 3 PM daily)
- Holiday enforcement (no bookings on company holidays)

---

## 2. Scope and Goals

### In Scope
- Seat booking for any working day
- Batch-wise and squad-wise eligibility enforcement
- Floater and regular seat differentiation
- Holiday blocking
- Post-3 PM advance booking window
- Visual seat map for a user to select their seat

### Out of Scope (for V1)
- Push notifications or email confirmations
- Admin panel for holiday management  
- Mobile native app (web-first)
- Recurring / permanent seat assignments
- Waitlist or queue system

---

## 3. Functional Requirements

| ID | Requirement |
|----|-------------|
| FR-01 | A user must be able to select a date and see seat availability for that date. |
| FR-02 | The system must have exactly 50 seats: 40 regular + 10 floater. |
| FR-03 | Floater seats (41–50) can only be booked by non-designation employees. |
| FR-04 | Regular seats (1–40) can only be booked by designation team employees. |
| FR-05 | There are 10 squads. Each squad has 8 members split into two batches of 4 members each. |
| FR-06 | Each squad covers 5 working days per week (combined, both batches). |
| FR-07 | Batch 1 works Mon–Wed in Week 1, Thu–Fri in Week 2. |
| FR-08 | Batch 2 works Thu–Fri in Week 1, Mon–Wed in Week 2. |
| FR-09 | A user can only book a seat for a date their batch is eligible for. |
| FR-10 | Advance booking for a future date is only allowed after 3:00 PM on the current day. |
| FR-11 | Bookings on declared company holidays are not permitted. |
| FR-12 | A user can see a visual seat map and click a seat to select it before confirming. |
| FR-13 | Already-booked seats must appear as unavailable in the UI. |

---

## 4. Non-Functional Requirements

| ID | Requirement |
|----|-------------|
| NFR-01 | The system must respond to seat availability queries within 500ms. |
| NFR-02 | The system must be accessible from a web browser (Chrome, Firefox, Edge). |
| NFR-03 | The seat map UI must be responsive and usable on both desktop and laptop screens. |
| NFR-04 | Booking data must be persisted reliably; no booking must be lost on a server restart. |
| NFR-05 | The system should gracefully handle concurrent bookings of the same seat. |

---

## 5. Assumptions and Constraints

- **Week parity** is determined by ISO Week Number. Odd-numbered ISO weeks = Week 1 in the rotation, even-numbered = Week 2.
- When we say "Batch 1 visits Mon–Wed in Week 1", this is a fixed, global rotation. There is no per-squad custom schedule.
- Each user belongs to exactly one squad and one batch. This is assumed to be stored in user profile data (populated from HR system or manually).
- A user can only make 1 booking per day.
- "Floater seats" are fixed at seat numbers 41–50. This is a physical zone in the office.
- Holidays are managed via a config list (not yet integrated with an external HR calendar).

---

## 6. System Overview

```
┌────────────────────────────────────────────────────────┐
│                    Browser (React SPA)                │
│                                                        │
│   ┌────────────┐    ┌─────────────┐   ┌────────────┐  │
│   │  Form      │    │  Seat Map   │   │  Booking   │  │
│   │  (sidebar) │    │  (grid)     │   │  State     │  │
│   └────────────┘    └─────────────┘   └────────────┘  │
│           │                │                 │         │
│           └────────────API Layer─────────────┘         │
└────────────────────────────────────────────────────────┘
                             │
                    ┌────────────────┐
                    │   Backend API  │
                    │  (Node/Express │
                    │   or Django)   │
                    └────────┬───────┘
                             │
                    ┌────────────────┐
                    │   Database     │
                    │  (PostgreSQL)  │
                    └────────────────┘
```

**Flow:**
1. User opens the app and sees today's date pre-selected.
2. User fills in Team Type, Squad, and Batch on the sidebar.
3. The seat grid renders, with seats colored based on availability + eligibility.
4. User clicks an available seat, then hits "Confirm Booking".
5. System validates all rules server-side, then persists the booking.

---

## 7. Data Model (LLD)

### 7.1 Tables

#### `users`
| Column       | Type          | Notes                           |
|--------------|---------------|---------------------------------|
| id           | UUID (PK)     |                                 |
| name         | VARCHAR(100)  |                                 |
| email        | VARCHAR(150)  | Unique                          |
| team_type    | ENUM          | `'designation'` or `'non_designation'` |
| squad_id     | INT (1–10)    | Null for non-designation        |
| batch_id     | INT (1 or 2)  | Null for non-designation        |
| created_at   | TIMESTAMP     |                                 |

#### `seats`
| Column       | Type          | Notes                           |
|--------------|---------------|---------------------------------|
| id           | INT (PK)      | 1 to 50                         |
| type         | ENUM          | `'regular'` or `'floater'`      |
| label        | VARCHAR(20)   | e.g., "Seat 45"                 |

> **Note:** Seats are static. IDs 1–40 are regular; 41–50 are floater. This table is seeded once and never modified.

#### `bookings`
| Column       | Type          | Notes                           |
|--------------|---------------|---------------------------------|
| id           | UUID (PK)     |                                 |
| user_id      | UUID (FK)     | References `users.id`           |
| seat_id      | INT (FK)      | References `seats.id`           |
| booking_date | DATE          |                                 |
| booked_at    | TIMESTAMP     | Server timestamp of booking     |
| status       | ENUM          | `'active'`, `'cancelled'`       |

> **Unique constraint:** `(seat_id, booking_date, status='active')` — prevents double booking one seat.  
> **Unique constraint:** `(user_id, booking_date, status='active')` — one booking per user per day.

#### `holidays`
| Column       | Type        | Notes                          |
|--------------|-------------|--------------------------------|
| id           | INT (PK)    |                                |
| date         | DATE        | Unique                         |
| name         | VARCHAR(100)| e.g., "Republic Day"           |

---

### 7.2 Entity Relationship Diagram

```
users ──< bookings >── seats
              │
              └──── (date) ──> holidays (check via JOIN or application layer)
```

---

## 8. Business Logic (LLD)

This section describes the exact logic used for each key rule. This is what the backend and frontend both implement.

---

### 8.1 Seat Type Enforcement

```
function canUserBookSeat(user, seat):
  if user.team_type == 'non_designation':
    return seat.type == 'floater'         // non-designation → floater only
  else:
    return seat.type == 'regular'         // designation → regular only
```

---

### 8.2 Batch Eligibility Check

The schedule rotates every two weeks using the ISO week number of the booking date.

```
function getBatchSchedule(isoWeekNumber, batchId):
  isOddWeek = (isoWeekNumber % 2 != 0)   // odd = rotation "Week 1"

  if batchId == 1:
    if isOddWeek:  return ['Monday', 'Tuesday', 'Wednesday']
    else:          return ['Thursday', 'Friday']

  if batchId == 2:
    if isOddWeek:  return ['Thursday', 'Friday']
    else:          return ['Monday', 'Tuesday', 'Wednesday']

function isEligible(user, bookingDate):
  dayOfWeek = bookingDate.dayOfWeek()  // Monday=1 ... Sunday=7
  if dayOfWeek in [Saturday, Sunday]: return false
  
  isoWeek = getISOWeekNumber(bookingDate)
  allowedDays = getBatchSchedule(isoWeek, user.batch_id)
  
  return dayOfWeek in allowedDays
```

**Scheduling Matrix (summary):**

| Batch | Odd ISO Weeks | Even ISO Weeks |
|-------|---------------|----------------|
| 1     | Mon, Tue, Wed | Thu, Fri       |
| 2     | Thu, Fri      | Mon, Tue, Wed  |

Combined, both batches from the same squad cover all 5 working days every week.

---

### 8.3 Advance Booking Window (3 PM Rule)

```
function isAdvanceBookingAllowed(bookingDate, currentDateTime):
  today = currentDateTime.date()
  
  if bookingDate == today:
    return true   // same-day booking is always allowed
  
  if bookingDate > today:
    return currentDateTime.hour >= 15   // 15:00 = 3 PM
  
  return false  // past dates cannot be booked
```

---

### 8.4 Holiday Check

```
function isHoliday(date, holidayList):
  return date in holidayList
```

The `holidayList` is a set of dates fetched from the `holidays` table at application startup (or cached for the day).

---

### 8.5 Full Booking Validation (Server-Side)

Before persisting any booking, run all checks in this order:

```
function validateBooking(user, seat_id, booking_date, currentDateTime):
  
  1. Reject if booking_date is in the past.
  2. Reject if booking_date is a weekend (Saturday or Sunday).
  3. Reject if booking_date is a holiday.
  4. Reject if advance booking window not open (3 PM rule).
  5. Reject if user is non-designation and seat is regular.
  6. Reject if user is designation and seat is floater.
  7. Reject if user's batch is not eligible for booking_date.
  8. Reject if seat is already booked on booking_date.
  9. Reject if user already has an active booking on booking_date.
  
  If all pass → create booking record.
```

> **Important:** All of this must be enforced **server-side**, even if the frontend already enforces it visually. The frontend enforcement is only for UX convenience.

---

## 9. Component Breakdown

### Frontend Components

```
App
├── Header
│    └── QA Time Simulator (dev only)
├── Sidebar (Booking Form)
│    ├── TeamTypeSelect
│    ├── SquadSelect       (conditional: designation only)
│    ├── BatchSelect       (conditional: designation only)
│    ├── DatePicker
│    └── ConfirmButton
└── SeatMapPanel
     ├── AlertBanner       (eligibility warnings)
     ├── SeatLegend
     ├── SeatGrid (Regular Seats 1–40)
     │    └── SeatCell × 40
     └── SeatGrid (Floater Seats 41–50)
          └── SeatCell × 10
```

### SeatCell States

| State      | Condition                                          | Color  |
|------------|----------------------------------------------------|--------|
| `available`| Not booked, user is eligible, seat type matches    | Green  |
| `floater`  | Not booked, non-designation user, floater seat     | Amber  |
| `booked`   | Someone else has booked this seat                  | Red    |
| `disabled` | Holiday / wrong batch / wrong team type / advance window not open | Grey |
| `selected` | User has clicked this seat (pending confirmation)  | Blue outline |

---

### Backend Modules

```
BookingService
├── getAvailability(date)          → returns seat status map
├── createBooking(userId, seatId, date) → validates + persists
└── cancelBooking(bookingId, userId)    → soft delete (status = cancelled)

EligibilityService
├── isBatchEligible(batchId, date) → returns boolean
└── canUserBookSeat(user, seat)    → returns boolean

HolidayService
└── isHoliday(date)                → returns boolean (uses cached list)
```

---

## 10. API Design (LLD)

### GET `/api/seats/availability?date=YYYY-MM-DD`

Returns current booking status of all 50 seats for the given date.

**Response:**
```json
{
  "date": "2026-04-14",
  "seats": [
    { "id": 1, "type": "regular", "status": "available" },
    { "id": 5, "type": "regular", "status": "booked" },
    { "id": 45, "type": "floater", "status": "booked" }
  ]
}
```

---

### POST `/api/bookings`

Creates a new booking.

**Request Body:**
```json
{
  "seat_id": 12,
  "booking_date": "2026-04-14"
}
```
> `user_id` is inferred from the auth token (not sent in body).

**Response (success):**
```json
{
  "booking_id": "uuid-...",
  "seat_id": 12,
  "booking_date": "2026-04-14",
  "status": "active"
}
```

**Response (failure):**
```json
{
  "error": "ADVANCE_BOOKING_NOT_OPEN",
  "message": "Bookings for future dates are only available after 3:00 PM."
}
```

**Error codes:**
| Code | Description |
|------|-------------|
| `NOT_ELIGIBLE` | User's batch is not scheduled for this date |
| `SEAT_TAKEN` | Seat already booked |
| `WRONG_SEAT_TYPE` | User cannot book this seat type |
| `HOLIDAY` | Date is a company holiday |
| `ADVANCE_BOOKING_NOT_OPEN` | It's too early to book future dates |
| `ALREADY_BOOKED_TODAY` | User already has a booking this day |

---

### DELETE `/api/bookings/:bookingId`

Cancels an existing booking (sets `status = 'cancelled'`).

---

### GET `/api/holidays`

Returns the list of holidays for the current year.

---

## 11. Edge Cases

| # | Scenario | Expected Behavior |
|---|----------|-------------------|
| E1 | Two users try to book the same seat at the same time | DB unique constraint catches it; second request gets `SEAT_TAKEN` error |
| E2 | User tries to book on a Saturday or Sunday | System rejects immediately; weekends are never available |
| E3 | Non-designation user tries to click a regular seat | Seat appears grey/disabled in UI; server rejects if bypassed |
| E4 | It's 2:59 PM and user tries to book for tomorrow | Blocked by the 3 PM rule. Shows info banner |
| E5 | Admin adds a new holiday that someone already booked | Existing bookings are not auto-cancelled (manual admin action needed) |
| E6 | Batch 1 user tries to book on a Batch 2 day | UI shows ineligibility warning; server returns `NOT_ELIGIBLE` |
| E7 | ISO week calculation at Jan 1 or Dec 31 (year boundary) | ISO week 53 or 1; standard ISO 8601 algorithm handles this correctly |
| E8 | User has no squad assigned (data issue) | Block booking; show "Profile incomplete" error |

---

## 12. Open Questions

| # | Question | Priority |
|---|----------|----------|
| Q1 | Should cancelled bookings free up the seat immediately for others? | High |
| Q2 | Can an admin override the 3 PM rule to open bookings early? | Medium |
| Q3 | How should holidays be managed? (config file, admin panel, HR API) | High |
| Q4 | Do users need to be authenticated? What auth method? (SSO, email OTP) | High |
| Q5 | Should there be a cap on how many days in advance a user can book? | Low |
| Q6 | What happens if an employee changes squad or batch mid-year? | Medium |
| Q7 | Is there a need to support multiple office locations in the future? | Low |
