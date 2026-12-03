// GitHub API through Node's fetch: works on self-hosted runners without the gh CLI
export const API = 'https://api.github.com'

function headers(token) {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
  }
}

export async function callApi(route, token, options = {}) {
  const url = `${API}${route}`
  const response = await fetch(url, { ...options, headers: headers(token) })
  if (!response.ok) {
    throw new Error(`GitHub answered ${response.status} on ${url}: ${await response.text()}`)
  }
  return response.status === 204 ? null : response.json()
}

// 100 at a time, until an incomplete page
export async function listAll(route, token) {
  const separator = route.includes('?') ? '&' : '?'
  const items = []
  for (let page = 1; ; page++) {
    const batch = await callApi(`${route}${separator}per_page=100&page=${page}`, token)
    items.push(...batch)
    if (batch.length < 100) return items
  }
}

export function githubEnvironment() {
  const { GITHUB_TOKEN: token, GITHUB_REPOSITORY: repository } = process.env
  if (!token || !repository) {
    throw new Error('Set GITHUB_TOKEN and GITHUB_REPOSITORY (e.g. organization/repository).')
  }
  return { token, repository }
}
