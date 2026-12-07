const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

function formatOne(value) {
  if (!value) return ""
  const [year, month, day] = value.split("-").map(Number)
  if (!year || !month || !day) return ""
  return `${day} ${MONTHS[month - 1]} ${year}`
}

export function formatDateRange(start, end) {
  const startLabel = formatOne(start)
  const endLabel = formatOne(end)
  if (startLabel && endLabel) return `${startLabel} — ${endLabel}`
  return startLabel || endLabel
}

export function isValidRange(start, end) {
  if (!start) return false
  if (!end) return true
  return end >= start
}
