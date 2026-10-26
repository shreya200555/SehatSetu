export function createIceCandidateQueue(pc, { onError } = {}) {
  let pending = [];
  let flushing = false;
  let closed = false;

  const reportError = (error) => {
    if (typeof onError === 'function') {
      onError(error);
    }
  };

  const add = async (candidate) => {
    if (closed || !candidate) return false;

    if (!pc.remoteDescription || flushing) {
      pending.push(candidate);
      return false;
    }

    try {
      await pc.addIceCandidate(candidate);
      return true;
    } catch (error) {
      reportError(error);
      return false;
    }
  };

  const flush = async () => {
    if (closed || flushing || !pc.remoteDescription || pending.length === 0) {
      return 0;
    }

    flushing = true;
    let added = 0;

    try {
      while (!closed && pc.remoteDescription && pending.length > 0) {
        const candidate = pending.shift();
        try {
          await pc.addIceCandidate(candidate);
          added += 1;
        } catch (error) {
          reportError(error);
        }
      }
    } finally {
      flushing = false;
    }

    return added;
  };

  const clear = () => {
    pending = [];
  };

  const close = () => {
    closed = true;
    clear();
  };

  return {
    add,
    flush,
    clear,
    close,
    size: () => pending.length,
    isClosed: () => closed,
  };
}
