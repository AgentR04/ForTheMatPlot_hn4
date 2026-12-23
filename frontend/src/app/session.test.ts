import { expect, test } from 'vitest'
import { queryClient } from '../api/client'
import { rememberUser, type User } from './session'

const person = (id: number) => ({ id, name: 'A', role: 'manager' }) as User
test('what one person fetched is gone when another signs in, in this tab or another', () => {
  rememberUser(person(1))
  queryClient.setQueryData(['/api/users', null, null], ['private'])
  queryClient.setQueryData(['/api/config', null, null], { demo: true })
  rememberUser(person(1))
  expect(queryClient.getQueryData(['/api/users', null, null])).toEqual(['private'])
  rememberUser(person(2))
  expect(queryClient.getQueryData(['/api/users', null, null])).toBeUndefined()
  expect(queryClient.getQueryData(['/api/config', null, null])).toEqual({ demo: true })
})
