/**
 * Escape special regular expression characters in user-supplied search strings
 * so they are matched as literal text and cannot cause ReDoS.
 */
function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
  escapeRegex,
};
