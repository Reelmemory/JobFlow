// Quote one complete relevant line. Never infer skills from a vacancy.
export function localDraft(
  cv: string,
  job: { title: string; company: string; description: string },
) {
  const keywords = (s: string) => new Set(s.toLowerCase().match(/\b[a-z]{4,}\b/g) || [])
  const title = keywords(job.title)
  const description = keywords(job.description)
  const candidates = cv
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(
      (line) =>
        line.length >= 20 &&
        line.length <= 240 &&
        !/[@\d]|https?:|www\.|address|birth|religion|marital|nationality|referee/i.test(line) &&
        /\b(documented|built|assisted|supported|developed|managed|studied|completed|designed|trained|helped|created|installed|configured|resolved|maintained|organized|organised|learned|skills)\b/i.test(
          line,
        ),
    )
  const score = (s: string) =>
    [...keywords(s)].reduce(
      (sum, word) => sum + (title.has(word) ? 3 : description.has(word) ? 1 : 0),
      0,
    )
  const excerpt = candidates.sort((a, b) => score(b) - score(a))[0]
  return [
    'Dear hiring team,',
    'I am applying for the ' + job.title + ' position at ' + job.company + '.',
    excerpt && score(excerpt) ? 'One example from my CV is “' + excerpt + '”' : '',
    'I would welcome the opportunity to discuss my application. Thank you for considering me.',
  ]
    .filter(Boolean)
    .join('\n\n')
}
