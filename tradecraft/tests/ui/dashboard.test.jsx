import { expect, jest, test } from '@jest/globals'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import BookingTabs from '../../src/components/BookingTabs'
import WorkspaceProvider from '../../src/components/WorkspaceProvider'
import { ToastProvider } from '../../src/components/Toasts'
import Bookings from '../../src/Pages/Bookings'
import Register from '../../src/Pages/Register'

const emptyBookings = { pending: [], upcoming: [], completed: [] }
const owner = '4987654321'
const initialFetch = globalThis.fetch
const json = (data) => Promise.resolve({ ok: true, headers: { get: () => 'application/json' }, json: async () => data })

function withShell(ui) {
  return render(<MemoryRouter><ToastProvider>{ui}</ToastProvider></MemoryRouter>)
}

test('booking filters announce selection and show status counts', async () => {
  const user = userEvent.setup()
  const onSelect = jest.fn()
  render(<BookingTabs activeTab="upcoming" bookings={{ ...emptyBookings, pending: [{}] }} onSelect={onSelect} />)
  expect(screen.getByRole('button', { name: /upcoming/i, pressed: true })).toHaveTextContent('0')
  const pending = screen.getByRole('button', { name: /pending/i, pressed: false })
  expect(pending).toHaveTextContent('1')
  await user.click(pending)
  expect(onSelect).toHaveBeenCalledWith('pending')
})

test('cancelling a booking opens a focusable dialog and sends the database action', async () => {
  const user = userEvent.setup()
  const workspace = { bookings: { ...emptyBookings, pending: [{ id: 'demo', skill: 'React', teacher: 'Sam', status: 'pending' }] } }
  const fetchMock = jest.fn().mockImplementationOnce(() => json(workspace)).mockImplementationOnce(() => json({ bookings: emptyBookings }))
  globalThis.fetch = fetchMock
  try {
  withShell(<WorkspaceProvider user={{ rollNo: owner }}><Bookings /></WorkspaceProvider>)
  await user.click(await screen.findByRole('button', { name: /pending/i }))
  const cancel = screen.getByRole('button', { name: /^cancel$/i })
  await user.click(cancel)
  const dialog = screen.getByRole('dialog', { name: /cancel this booking/i })
  expect(dialog).toHaveFocus()
  await user.keyboard('{Escape}')
  expect(cancel).toHaveFocus()
  await user.click(cancel)
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel booking' }))
  expect(await screen.findByText(/no pending sessions/i)).toBeInTheDocument()
  expect(screen.getByText('Booking cancelled.')).toBeInTheDocument()
  expect(fetchMock).toHaveBeenLastCalledWith('/api/bookings/change', expect.objectContaining({ body: JSON.stringify({ id: 'demo', action: 'cancel' }) }))
  } finally { globalThis.fetch = initialFetch }
})

test('registration highlights invalid fields and submits a corrected profile', async () => {
  const user = userEvent.setup()
  const onLogin = jest.fn()
  const fetchMock = jest.fn(() => json({ rollNo: owner, name: 'Jane Doe' }))
  globalThis.fetch = fetchMock
  try {
  withShell(<Register onLogin={onLogin} />)
  const submit = screen.getByRole('button', { name: 'Create account' })
  await user.click(submit)
  expect(screen.getByLabelText('Roll number')).toHaveAccessibleDescription('Roll number is required.')
  expect(onLogin).not.toHaveBeenCalled()
  await user.type(screen.getByLabelText('Full name'), 'Jane Doe')
  await user.type(screen.getByLabelText('Roll number'), owner)
  await user.type(screen.getByLabelText('Email'), 'jane@example.com')
  await user.type(screen.getByLabelText('Password'), 'TestPassword123')
  const campus = screen.getByLabelText('Campus')
  await user.selectOptions(campus, within(campus).getAllByRole('option')[1])
  const department = screen.getByLabelText('Department')
  await user.selectOptions(department, within(department).getAllByRole('option')[1])
  await user.type(screen.getByLabelText('Skills you can teach'), 'React, CSS')
  await user.click(submit)
  await waitFor(() => expect(onLogin).toHaveBeenCalledWith({ rollNo: owner, name: 'Jane Doe' }))
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({ fullName: 'Jane Doe', skillsToTeach: ['React', 'CSS'] })
  } finally { globalThis.fetch = initialFetch }
})
