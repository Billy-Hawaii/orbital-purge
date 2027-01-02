// Local-dev only: reload the game tab after the content workbench saves a
// validated JSON file. Production hosts (including Ember) never poll.
if (typeof window !== 'undefined' && ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)) {
  let seenVersion = null;
  const poll = async () => {
    try {
      const res = await fetch('/api/content/version', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (seenVersion === null) { seenVersion = data.version; return; }
      if (data.version !== seenVersion) location.reload();
    } catch { /* plain static host or server restarting */ }
  };
  poll();
  setInterval(poll, 900);
}
