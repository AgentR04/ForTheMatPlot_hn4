const QUEUE_KEY = 'circulens_offline_queue';

export const queueScan = (endpoint, payload) => {
  const queue = getQueue();
  queue.push({
    endpoint,
    payload,
    timestamp: new Date().toISOString(),
    retries: 0,
    id: Date.now() + Math.random()
  });
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
};

export const getQueue = () => {
  const queueStr = localStorage.getItem(QUEUE_KEY);
  return queueStr ? JSON.parse(queueStr) : [];
};

export const flushQueue = async () => {
  const queue = getQueue();
  const results = [];
  
  for (const item of queue) {
    if (item.retries >= 3) {
      results.push({ id: item.id, status: 'failed', reason: 'Max retries exceeded' });
      continue;
    }
    
    try {
      const response = await fetch(item.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item.payload)
      });
      
      if (response.ok) {
        results.push({ id: item.id, status: 'success' });
      } else {
        item.retries++;
        results.push({ id: item.id, status: 'retry', retries: item.retries });
      }
    } catch (error) {
      item.retries++;
      results.push({ id: item.id, status: 'retry', retries: item.retries, error: error.message });
    }
  }
  
  // Remove successful items
  const newQueue = queue.filter(item => 
    !results.find(r => r.id === item.id && r.status === 'success')
  );
  
  localStorage.setItem(QUEUE_KEY, JSON.stringify(newQueue));
  
  return results;
};

export const getQueueStatus = () => {
  const queue = getQueue();
  return {
    count: queue.length,
    items: queue
  };
};

// Auto-flush on reconnect
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    flushQueue().then(results => {
      console.log('Offline queue flushed:', results);
    });
  });
}
