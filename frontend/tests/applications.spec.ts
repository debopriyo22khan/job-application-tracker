import { expect, type Page, test } from "@playwright/test"
import { createApplications, getToken } from "./utils/applicationsApi"
import { createUser } from "./utils/privateApi"
import {
  randomCompany,
  randomEmail,
  randomPassword,
  randomPosition,
} from "./utils/random"
import { logInUser } from "./utils/user"

/** A brand-new user per describe block keeps tests independent of each other. */
async function newUser() {
  const email = randomEmail()
  const password = randomPassword()
  await createUser({ email, password })
  return { email, password }
}

async function openAddDialog(page: Page) {
  await page.getByRole("button", { name: "Add Application" }).click()
  await expect(page.getByRole("dialog")).toBeVisible()
}

function row(page: Page, text: string) {
  return page.getByRole("row").filter({ hasText: text })
}

test("Applications page is reachable from the sidebar", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("link", { name: "Applications" }).click()
  await expect(page).toHaveURL(/\/applications/)
  await expect(
    page.getByRole("heading", { name: "Applications", exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole("button", { name: "Add Application" }),
  ).toBeVisible()
})

test.describe("Empty state", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("A new user sees the empty state and zero stats", async ({ page }) => {
    const { email, password } = await newUser()
    await logInUser(page, email, password)

    await expect(page.getByTestId("stat-total")).toContainText("0")
    await page.goto("/applications")
    await expect(
      page.getByText("You haven't added any applications yet"),
    ).toBeVisible()
  })
})

test.describe("Creating applications", () => {
  test.use({ storageState: { cookies: [], origins: [] } })
  let user: { email: string; password: string }

  test.beforeAll(async () => {
    user = await newUser()
  })

  test.beforeEach(async ({ page }) => {
    await logInUser(page, user.email, user.password)
    await page.goto("/applications")
  })

  test("Create an application with every field", async ({ page }) => {
    const company = randomCompany()
    await openAddDialog(page)
    await page.getByRole("dialog").getByLabel("Company").fill(company)
    await page
      .getByRole("dialog")
      .getByLabel("Position")
      .fill("Associate Software Engineer")
    await page.getByRole("dialog").getByLabel("Status").click()
    await page.getByRole("option", { name: "Interview" }).click()
    await page.getByRole("dialog").getByLabel("Applied on").fill("2026-11-20")
    await page.getByRole("dialog").getByLabel("Location").fill("Bengaluru")
    await page
      .getByRole("dialog")
      .getByLabel("Salary range")
      .fill("4.5 - 6.5 LPA")
    await page
      .getByRole("dialog")
      .getByLabel("Job posting link")
      .fill("https://example.com/job/1")
    await page
      .getByRole("dialog")
      .getByLabel("Notes")
      .fill("Cleared the online assessment")
    await page.getByRole("button", { name: "Save" }).click()

    await expect(page.getByText("Application added")).toBeVisible()
    const added = row(page, company)
    await expect(added).toContainText("Associate Software Engineer")
    await expect(added).toContainText("Interview")
    await expect(added).toContainText("Bengaluru")
    await expect(added).toContainText("20 Nov 2026")
    await expect(
      added.getByRole("link", { name: `Open the ${company} job posting` }),
    ).toHaveAttribute("href", "https://example.com/job/1")
  })

  test("Only company and position are required; status defaults to Applied", async ({
    page,
  }) => {
    const company = randomCompany()
    await openAddDialog(page)
    await page.getByRole("dialog").getByLabel("Company").fill(company)
    await page.getByRole("dialog").getByLabel("Position").fill(randomPosition())
    await page.getByRole("button", { name: "Save" }).click()

    await expect(page.getByText("Application added")).toBeVisible()
    await expect(row(page, company).getByTestId("status-badge")).toHaveText(
      "Applied",
    )
  })

  test("Company and position are required", async ({ page }) => {
    await openAddDialog(page)
    await page.getByRole("dialog").getByLabel("Company").fill("")
    await page.getByRole("dialog").getByLabel("Company").blur()
    await page.getByRole("dialog").getByLabel("Position").fill("")
    await page.getByRole("dialog").getByLabel("Position").blur()

    await expect(page.getByText("Company is required")).toBeVisible()
    await expect(page.getByText("Position is required")).toBeVisible()
  })

  test("Job link must be a web address", async ({ page }) => {
    await openAddDialog(page)
    await page.getByRole("dialog").getByLabel("Company").fill(randomCompany())
    await page.getByRole("dialog").getByLabel("Position").fill(randomPosition())
    await page
      .getByRole("dialog")
      .getByLabel("Job posting link")
      .fill("not a link")
    await page.getByRole("button", { name: "Save" }).click()

    await expect(
      page.getByText("Enter a link starting with http:// or https://"),
    ).toBeVisible()
    await expect(page.getByRole("dialog")).toBeVisible()
  })

  test("Cancel closes the dialog without saving", async ({ page }) => {
    const company = randomCompany()
    await openAddDialog(page)
    await page.getByRole("dialog").getByLabel("Company").fill(company)
    await page.getByRole("button", { name: "Cancel" }).click()

    await expect(page.getByRole("dialog")).not.toBeVisible()
    await expect(page.getByText(company)).not.toBeVisible()
  })
})

test.describe("Editing, moving and deleting", () => {
  test.use({ storageState: { cookies: [], origins: [] } })
  let user: { email: string; password: string }
  let company: string

  test.beforeAll(async () => {
    user = await newUser()
  })

  test.beforeEach(async ({ page }) => {
    company = randomCompany()
    const token = await getToken(user.email, user.password)
    await createApplications(token, [
      { company, position: "Backend Developer", status: "applied" },
    ])
    await logInUser(page, user.email, user.password)
    await page.goto("/applications")
  })

  async function openActions(page: Page) {
    await page.getByRole("button", { name: `Actions for ${company}` }).click()
  }

  test("Edit an application", async ({ page }) => {
    await openActions(page)
    await page.getByRole("menuitem", { name: "Edit Application" }).click()
    await page
      .getByRole("dialog")
      .getByLabel("Position")
      .fill("Full Stack Developer")
    await page.getByRole("dialog").getByLabel("Location").fill("Remote")
    await page.getByRole("button", { name: "Save" }).click()

    await expect(page.getByText("Application updated")).toBeVisible()
    await expect(row(page, company)).toContainText("Full Stack Developer")
    await expect(row(page, company)).toContainText("Remote")
  })

  test("Move an application to another status", async ({ page }) => {
    await openActions(page)
    await page.getByRole("menuitem", { name: "Move to" }).click()
    await page.getByRole("menuitem", { name: "Offer" }).click()

    await expect(page.getByText("Moved to Offer")).toBeVisible()
    await expect(row(page, company).getByTestId("status-badge")).toHaveText(
      "Offer",
    )
  })

  test("Delete an application", async ({ page }) => {
    await openActions(page)
    await page.getByRole("menuitem", { name: "Delete Application" }).click()
    await expect(page.getByRole("dialog")).toContainText(company)
    await page.getByRole("button", { name: "Delete" }).click()

    await expect(page.getByText("Application deleted")).toBeVisible()
    await expect(row(page, company)).toHaveCount(0)
  })
})

test.describe("Search, filters and dashboard", () => {
  test.use({ storageState: { cookies: [], origins: [] } })
  let user: { email: string; password: string }

  test.beforeAll(async () => {
    user = await newUser()
    const token = await getToken(user.email, user.password)
    await createApplications(token, [
      {
        company: "Accenture",
        position: "Associate Software Engineer",
        status: "interview",
      },
      { company: "Infosys", position: "Systems Engineer", status: "applied" },
      { company: "Wipro", position: "Project Engineer", status: "applied" },
      { company: "Zoho", position: "Backend Developer", status: "rejected" },
      {
        company: "Freshworks",
        position: "Frontend Developer",
        status: "offer",
      },
    ])
  })

  test.beforeEach(async ({ page }) => {
    await logInUser(page, user.email, user.password)
  })

  test("Filter by status", async ({ page }) => {
    await page.goto("/applications")
    await page.getByLabel("Filter by status").click()
    await page.getByRole("option", { name: "Applied" }).click()

    await expect(page).toHaveURL(/status=applied/)
    await expect(page.getByTestId("results-count")).toHaveText(
      "2 applications match your filters",
    )
    await expect(row(page, "Infosys")).toBeVisible()
    await expect(row(page, "Wipro")).toBeVisible()
    await expect(row(page, "Accenture")).toHaveCount(0)
  })

  test("Search by company or position, then clear", async ({ page }) => {
    await page.goto("/applications")
    await page.getByLabel("Search applications").fill("developer")

    await expect(page).toHaveURL(/search=developer/)
    await expect(page.getByTestId("results-count")).toHaveText(
      "2 applications match your filters",
    )
    await expect(row(page, "Zoho")).toBeVisible()
    await expect(row(page, "Freshworks")).toBeVisible()

    await page.getByRole("button", { name: "Clear filters" }).click()
    await expect(page.getByTestId("results-count")).toHaveText("5 applications")
  })

  test("Search with no matches shows a message", async ({ page }) => {
    await page.goto("/applications?search=nonexistent-company")
    await expect(
      page.getByText("No applications match your filters"),
    ).toBeVisible()
  })

  test("Dashboard shows counts per status and links to the filtered list", async ({
    page,
  }) => {
    await page.goto("/")
    await expect(page.getByTestId("stat-total")).toContainText("5")
    await expect(page.getByTestId("stat-applied")).toContainText("2")
    await expect(page.getByTestId("stat-interview")).toContainText("1")
    await expect(page.getByTestId("stat-offer")).toContainText("1")
    await expect(page.getByTestId("stat-rejected")).toContainText("1")
    await expect(page.getByText("Recently updated")).toBeVisible()

    await page.getByTestId("stat-offer").click()
    await expect(page).toHaveURL(/\/applications\?status=offer/)
    await expect(row(page, "Freshworks")).toBeVisible()
  })

  test("Applications are private to each user", async ({ page }) => {
    const other = await newUser()
    await page.evaluate(() => localStorage.removeItem("access_token"))
    await logInUser(page, other.email, other.password)
    await page.goto("/applications")
    await expect(
      page.getByText("You haven't added any applications yet"),
    ).toBeVisible()
  })
})
