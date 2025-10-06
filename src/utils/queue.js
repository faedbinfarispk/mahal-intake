const KEY = 'mahal_queue'

export function enqueue(item) {
  const q = read()
  q.push(item)
  write(q)
}

export function peek() {
  const q = read()
  return q[0] || null
}

export function dequeue() {
  const q = read()
  const first = q.shift()
  write(q)
  return first
}

export function hasItems() {
  return read().length > 0
}

export function read() {
  try {
    const v = localStorage.getItem(KEY)
    return v ? JSON.parse(v) : []
  } catch {
    return []
  }
}

function write(q) {
  try {
    localStorage.setItem(KEY, JSON.stringify(q))
  } catch {
    // ignore
  }
}


