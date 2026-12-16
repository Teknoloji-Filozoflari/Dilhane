// When the local server is password protected, a session that has expired (or
// a token that was changed meanwhile) makes it answer 401 to the page's own
// requests. Reloading shows the sign-in page again, instead of leaving a screen
// full of failed saves and lookups.
const LOGIN_HEADER = "x-english-desk-login";
let reloading = false;
const original = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const response = await original(input, init);
  if (
    !reloading &&
    response.status === 401 &&
    response.headers.get(LOGIN_HEADER) === "required"
  ) {
    reloading = true;
    window.location.reload();
  }
  return response;
};
