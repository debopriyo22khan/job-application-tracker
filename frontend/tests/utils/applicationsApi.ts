// Seeds data through the real API so UI tests can focus on what they check.
import {
  ApplicationsService,
  type JobApplicationCreate,
  LoginService,
} from "../../src/client"
import { client } from "../../src/client/client.gen"

client.setConfig({
  baseURL: `${process.env.VITE_API_URL}`,
})

export async function getToken(email: string, password: string) {
  const response = await LoginService.loginAccessToken({
    body: { username: email, password },
  })
  return response.data.access_token
}

export async function createApplications(
  token: string,
  applications: JobApplicationCreate[],
) {
  for (const body of applications) {
    await ApplicationsService.createApplication({
      body,
      headers: { Authorization: `Bearer ${token}` },
    })
  }
}
