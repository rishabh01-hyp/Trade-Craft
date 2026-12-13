import { memo } from 'react'

const tabs = [
  ['upcoming', 'Upcoming'],
  ['pending', 'Pending'],
  ['completed', 'Completed'],
]

export default memo(function BookingTabs({ activeTab, bookings, onSelect }) {
  return (
    <div className="booking-tabs" role="group" aria-label="Filter bookings by status">
      {tabs.map(([id, label]) => (
        <button key={id} type="button" className={`booking-tab ${activeTab === id ? 'active' : ''}`}
          aria-pressed={activeTab === id} onClick={() => onSelect(id)}>
          {label}<span className="tab-count">{bookings[id].length}</span>
        </button>
      ))}
    </div>
  )
})
