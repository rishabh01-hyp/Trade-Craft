import { expect, jest, test } from '@jest/globals'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import WorkspaceProvider from '../../src/components/WorkspaceProvider'
import { ToastProvider } from '../../src/components/Toasts'
import Login from '../../src/Pages/Login'
import Register from '../../src/Pages/Register'
import MySkills from '../../src/Pages/MySkills'
import { dbApi } from '../../src/services/dbApi'

jest.mock('../../src/services/dbApi', () => ({ dbApi: jest.fn() }))

function withShell(ui) {
  dbApi.mockReset()
  return render(<MemoryRouter><ToastProvider>{ui}</ToastProvider></MemoryRouter>)
}

const account = { id: 'student-1', name: 'Jane Doe' }

test('login sends email and password and opens the signed-in workspace', async () => {
  const user = userEvent.setup()
  const onLogin = jest.fn()
  withShell(<Login onLogin={onLogin} />)
  dbApi.mockResolvedValue(account)
  await user.type(screen.getByLabelText('Email'), 'jane@example.com')
  await user.type(screen.getByLabelText('Password'), 'TestPassword123')
  await user.click(screen.getByRole('button', { name: 'Continue' }))
  await waitFor(() => expect(onLogin).toHaveBeenCalledWith(account))
  expect(dbApi).toHaveBeenCalledWith('login', { email: 'jane@example.com', password: 'TestPassword123' })
})

test('registration validates fields and submits a profile with initial teaching skills', async () => {
  const user = userEvent.setup()
  const onLogin = jest.fn()
  withShell(<Register onLogin={onLogin} />)
  dbApi.mockResolvedValue(account)
  const submit = screen.getByRole('button', { name: 'Create account' })
  await user.click(submit)
  expect(screen.getByLabelText('Roll number')).toHaveAccessibleDescription('Roll number is required.')
  expect(onLogin).not.toHaveBeenCalled()
  await user.type(screen.getByLabelText('Full name'), 'Jane Doe')
  await user.type(screen.getByLabelText('Roll number'), '4987654321')
  await user.type(screen.getByLabelText('Email'), 'jane@example.com')
  await user.type(screen.getByLabelText('Password'), 'TestPassword123')
  const campus = screen.getByLabelText('Campus')
  await user.selectOptions(campus, within(campus).getAllByRole('option')[1])
  const department = screen.getByLabelText('Department')
  await user.selectOptions(department, within(department).getAllByRole('option')[1])
  await user.type(screen.getByLabelText('Skills you can teach'), 'React, CSS')
  await user.click(submit)
  await waitFor(() => expect(onLogin).toHaveBeenCalledWith(account))
  expect(dbApi).toHaveBeenCalledWith('register', expect.objectContaining({ fullName: 'Jane Doe', skillsToTeach: ['React', 'CSS'] }))
})

test('learning skills are saved through the workspace API', async () => {
  const user = userEvent.setup()
  dbApi.mockReset().mockResolvedValueOnce({ skills: { teaches: ['React'], learning: [] } })
    .mockResolvedValueOnce({ skills: { teaches: ['React'], learning: ['Python'] } })
  render(<ToastProvider><WorkspaceProvider user={account}><MySkills /></WorkspaceProvider></ToastProvider>)
  const input = await screen.findByLabelText('Add a skill you want to learn')
  await user.type(input, 'Python{Enter}')
  expect(await screen.findByRole('button', { name: 'Remove Python' })).toBeInTheDocument()
  expect(dbApi).toHaveBeenLastCalledWith('skills', { name: 'Python', kind: 'learning', add: true })
})
