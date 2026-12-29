/*
 * What one small, made-up controller says in Modbus/TCP: the bytes of a
 * question and of its answer, each with what it means. Nothing here touches a
 * page or a network, so the builder, the page and the tests share it.
 */

export const PUMP = 40;
export const TANK = 41;
export const UNIT = 1;
export const START = { [PUMP]: 55, [TANK]: 71 };

const hex = (value, bytes) => value.toString(16).toUpperCase().padStart(bytes * 2, "0").match(/../g).join(" ");
const part = (value, bytes, says, kind = "") => ({ hex: hex(value, bytes), says, kind });

// Everything after the length is counted in it, so it is worked out last.
const message = (id, says, body) => {
  const after = [part(UNIT, 1, "which device"), ...body];
  const length = after.reduce((sum, item) => sum + item.hex.split(" ").length, 0);
  return [part(id, 2, says), part(0, 2, "always zero"), part(length, 2, `${length} bytes follow`), ...after];
};

/* A read of one register, or a write when there is a value. Returns the two
   messages, and the registers as they are afterwards. */
export const talk = ({ id, register, value = null, registers = START }) => {
  const write = value !== null;
  const known = Object.hasOwn(registers, register);
  const code = write ? 6 : 3;
  const word = write ? "write" : "read";
  const question = message(id, "question number", [
    part(code, 1, word, word),
    part(register, 2, `register ${register}`),
    write ? part(value, 2, `new value: ${value}`, "value") : part(1, 2, "how many: 1")
  ]);
  if (!known) {
    return { question, registers, refused: true, answer: message(id, "the same number", [part(code + 128, 1, `${word}, refused`, "refused"), part(2, 1, "no such register", "refused")]) };
  }
  if (write) {
    // the controller sends the order back once it has done it
    return {
      question,
      registers: { ...registers, [register]: value },
      refused: false,
      answer: message(id, "the same number", [part(code, 1, word, word), part(register, 2, `register ${register}`), part(value, 2, `value: ${value}`, "value")])
    };
  }
  return { question, registers, refused: false, answer: message(id, "the same number", [part(code, 1, word, word), part(2, 1, "2 bytes of data"), part(registers[register], 2, `value: ${registers[register]}`, "value")]) };
};

export const plain = (parts) => parts.map((item) => item.hex).join(" ");

/* The tank fills until what runs out matches what the pump puts in. At 55 per
   cent it settles at 71. From 77 up, it settles over the top. */
export const settles = (speed) => Math.min(105, speed * 1.3);
