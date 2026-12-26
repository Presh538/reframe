/** Requests to start from, by what someone wants the motion to do. Each names the movement, its timing and how it ends. */
export const IDEAS = [
  { value: 'enter', label: 'Entrances', prompts: [
    'Bring each part in one after another, rising and settling softly',
    'Pop the main shape in first, then let the details follow',
    'Unfold the artwork from its centre, with a small overshoot',
    'Drop the pieces in from above so they land and squash slightly',
  ] },
  { value: 'loop', label: 'Loops', prompts: [
    'Make it breathe gently in a loop, about three seconds long',
    'Float the main shape up and down while the small parts drift',
    'Turn the outer parts slowly and keep the middle still',
    'Send a soft wave through the parts from left to right, on repeat',
  ] },
  { value: 'life', label: 'Characters', prompts: [
    'Make the character blink and tilt its head now and then',
    'Wave the arm from the shoulder, twice, then rest',
    'Make it walk on the spot in a smooth loop',
    'Give it a happy little jump, with a squash on landing',
  ] },
  { value: 'notice', label: 'Attention', prompts: [
    'Give it a quick shake, like a notification',
    'Pulse the main shape twice, then stop',
    'Make the small details twinkle at different times',
    'Lift it slightly and settle back, as if pressed',
  ] },
  { value: 'colour', label: 'Colour', prompts: [
    'Put it on a dark background with colours that stand out',
    'Make the colours softer and more pastel',
    'Turn it into shades of a single colour',
    'Add a warm background and a little space around it',
  ] },
] as const
export type IdeaGroup = (typeof IDEAS)[number]['value']
