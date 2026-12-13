// Multinomial naive Bayes with add-one smoothing and equal class priors.
const examples = {
  Database: ['database pool timeout sql connection', 'postgres connection exhausted query blocked'],
  Delivery: ['mail bounce smtp rejected email','recipient inbox delivery delayed message'],
  Storage: ['disk full upload failed space','storage quota exceeded file write']
}
const tokenize = text => text.toLowerCase().match(/[a-z]+/g) ?? []
const training = Object.entries(examples).map(([team, samples]) =>
  ({team, words:tokenize(samples.join(' '))}))
const vocabulary = new Set(training.flatMap(t => t.words))

export function suggest(text) {
  const evidence = [...new Set(tokenize(text).filter(t => vocabulary.has(t)))]
  const ranked = training.map(({team,words}) => {
    const score = evidence.reduce((total, term) => {
      const count = words.filter(w => w === term).length
      return total + Math.log((count + 1) / (words.length + vocabulary.size))
    }, 0)
    return {team,score}
  }).sort((a,b) => b.score - a.score)
  const ambiguous = ranked[0].score - ranked[1].score < 0.45
  return {team:ambiguous ? 'Manual review' : ranked[0].team, evidence}
}
