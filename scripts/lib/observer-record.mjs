/*
 * One record, field by field, for Observer's event, tool and log pages. A line
 * is "Name = normal ~ suspicious | what it means ! why the second value stands
 * out". Leave out the "~" and the "!" when both sides are the same.
 */
export const readRecord = (page, block, errors) => {
  const record = { fields: [] };
  for (const line of block.split("\n")) {
    const [, key, value] = /^(log|then): (.+)$/.exec(line) || [];
    if (key === "log") { [record.record, record.phrase] = value.split(" | "); continue; }
    if (key) { record.then = value; continue; }
    const [, name, shown, note, why] = /^(\S.*?) = (.+?) \| (.+?)(?: ! (.+))?$/.exec(line) || [];
    if (!name) { errors.push(`${page}: cannot read "${line}"`); continue; }
    const [usual, odd] = shown.split(" ~ ");
    if (Boolean(odd) !== Boolean(why)) errors.push(`${page}: ${name} needs a second value and why it stands out, or neither`);
    record.fields.push({ name, value: usual, ...(odd && { odd, why }), note });
  }
  // A few records hold nothing but the time. Then "then:" has to say what to look at instead.
  if (!record.phrase || !(record.fields.length || record.then)) errors.push(`${page}: Record needs "log: which record | on which computer" and its fields`);
  return record;
};
