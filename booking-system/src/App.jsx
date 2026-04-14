import React, { useState, useEffect, useMemo } from 'react';
import { 
  formatYYYYMMDD, 
  isEligibleForBooking, 
  isAdvanceBookingOpen, 
  isHoliday,
} from './utils';

/* ICONS */
import { FaChair, FaUserAlt, FaCalendarAlt, FaLayerGroup } from "react-icons/fa";
import { MdEventSeat } from "react-icons/md";
import { IoMdTime } from "react-icons/io";

/* CONSTANTS */
const TOTAL_SEATS = 50;
const FIXED_SEATS = 40;

/* ===============================
   🔥 Seat Allocation Logic
================================ */
function allocateSeat({ selectedSeat, bookings, date, teamType }) {
  const dayBookings = bookings[date] || {};

  if (dayBookings[selectedSeat]) {
    return { error: "Seat already booked" };
  }

  const isFloater = selectedSeat > FIXED_SEATS;

  if (!isFloater && teamType !== "designation") {
    return { error: "Only designation team can book fixed seats" };
  }

  return { success: true };
}

function App() {

  /* STATE */
  const [teamType, setTeamType] = useState('designation');
  const [squadId, setSquadId] = useState('1');
  const [batchId, setBatchId] = useState('1');
  const [selectedDate, setSelectedDate] = useState(formatYYYYMMDD(new Date()));
  const [selectedSeat, setSelectedSeat] = useState(null);
  const [notification, setNotification] = useState(null);

  const [showDevTool, setShowDevTool] = useState(false);
  const [simulatedTime, setSimulatedTime] = useState(new Date().toISOString().slice(0, 16));

  const parsedTime = new Date(simulatedTime);
  const todaysDateStr = formatYYYYMMDD(parsedTime);

  /* BOOKINGS */
  const [bookings, setBookings] = useState({
    [formatYYYYMMDD(new Date())]: {
      5: { teamType: 'designation', squadId: '1' },
      12: { teamType: 'designation', squadId: '2' },
      45: { teamType: 'non-designation' }
    }
  });

  useEffect(() => {
    setSelectedSeat(null);
    setNotification(null);
  }, [selectedDate, teamType, squadId, batchId]);

  const notify = (type, message) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 3000);
  };

  /* BOOKING */
  const handleBookingSubmit = () => {
    if (!selectedSeat) {
      notify('error', 'Please select a seat.');
      return;
    }

    if (selectedDate > todaysDateStr && !isAdvanceBookingOpen(parsedTime)) {
      notify('error', 'Booking opens after 3 PM.');
      return;
    }

    if (!isEligibleForBooking(selectedDate, teamType, batchId)) {
      notify('error', 'Your batch is not allowed today.');
      return;
    }

    const result = allocateSeat({
      selectedSeat,
      bookings,
      date: selectedDate,
      teamType
    });

    if (result.error) {
      notify('error', result.error);
      return;
    }

    setBookings(prev => ({
      ...prev,
      [selectedDate]: {
        ...prev[selectedDate],
        [selectedSeat]: { teamType, squadId, batchId }
      }
    }));

    notify('success', `Seat ${selectedSeat} booked!`);
    setSelectedSeat(null);
  };

  /* SEATS */
  const seats = useMemo(() => {
    return Array.from({ length: TOTAL_SEATS }, (_, i) => {
      const id = i + 1;
      return {
        id,
        type: id <= FIXED_SEATS ? "FIXED" : "FLOATER"
      };
    });
  }, []);

  const dayBookings = bookings[selectedDate] || {};
  const isAdvanceRestricted = selectedDate > todaysDateStr && !isAdvanceBookingOpen(parsedTime);
  const isEligible = isEligibleForBooking(selectedDate, teamType, batchId);
  const isHolidayDate = isHoliday(selectedDate);

  /* SEAT RENDER */
  const renderSeat = (seat) => {
    const isBooked = !!dayBookings[seat.id];
    let classNames = ['seat'];
    let canSelect = false;

    if (isBooked) {
      classNames.push('booked');
    } else if (isHolidayDate || isAdvanceRestricted || !isEligible) {
      classNames.push('disabled');
    } else {
      const allowed =
        (seat.type === "FIXED" && teamType === "designation") ||
        seat.type === "FLOATER";

      if (allowed) {
        classNames.push(seat.type === "FLOATER" ? 'floater' : 'available');
        canSelect = true;
      } else {
        classNames.push('disabled');
      }
    }

    if (selectedSeat === seat.id) {
      classNames.push('selected');
    }

    return (
      <div
        key={seat.id}
        title={
          isBooked
            ? `Booked (${dayBookings[seat.id]?.teamType})`
            : "Available"
        }
        className={classNames.join(' ')}
        onClick={() => {
          if (canSelect && !isBooked) {
            setSelectedSeat(seat.id);
          }
        }}
      >
        {seat.id}
      </div>
    );
  };

  return (
    <div className="container">

      {/* HEADER */}
      <header className="header">
        <h1><FaChair /> Office Booking System</h1>
        <p>Smart seat allocation system</p>

        <button className="dev-toggle" onClick={() => setShowDevTool(!showDevTool)}>
          <IoMdTime /> {showDevTool ? 'Hide Test Tools' : 'Simulate Time'}
        </button>

        {showDevTool && (
          <div className="dev-panel">
            <input 
              type="datetime-local" 
              value={simulatedTime}
              onChange={(e) => setSimulatedTime(e.target.value)}
            />
          </div>
        )}
      </header>

      <div className="layout">

        {/* SIDEBAR */}
        <aside className="sidebar">

          <div className="form-field">
            <label><FaUserAlt /> Team Type</label>
            <select value={teamType} onChange={(e) => setTeamType(e.target.value)}>
              <option value="designation">Designation</option>
              <option value="non-designation">Floater</option>
            </select>
          </div>

          {teamType === 'designation' && (
            <>
              <div className="form-field">
                <label><FaLayerGroup /> Squad</label>
                <select value={squadId} onChange={(e) => setSquadId(e.target.value)}>
                  {[...Array(10)].map((_, i) => (
                    <option key={i+1} value={i+1}>Squad {i+1}</option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label><MdEventSeat /> Batch</label>
                <select value={batchId} onChange={(e) => setBatchId(e.target.value)}>
                  <option value="1">Batch 1</option>
                  <option value="2">Batch 2</option>
                </select>
              </div>
            </>
          )}

          <div className="form-field">
            <label><FaCalendarAlt /> Date</label>
            <input 
              type="date" 
              value={selectedDate}
              min={todaysDateStr}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          </div>

          <button 
            className="submit-btn"
            onClick={handleBookingSubmit}
            disabled={!selectedSeat || !isEligible || isAdvanceRestricted || isHolidayDate}
          >
            <FaChair /> {selectedSeat ? `Confirm Seat ${selectedSeat}` : 'Select Seat'}
          </button>

        </aside>

        {/* MAIN */}
        <main className="main-content">

          {notification && (
            <div className={`notification ${notification.type}`}>
              {notification.message}
            </div>
          )}

          <h3>Regular Seats (1-40)</h3>
          <div className="seating-grid">
            {seats.filter(s => s.type === "FIXED").map(renderSeat)}
          </div>

          <h3>Floater Seats (41-50)</h3>
          <div className="seating-grid">
            {seats.filter(s => s.type === "FLOATER").map(renderSeat)}
          </div>

        </main>

      </div>
    </div>
  );
}

export default App;