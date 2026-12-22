export const ANYA_TOOLS = [
  {
    type: 'function',
    name: 'set_expression',
    description: 'Change Anya\'s facial expression.',
    parameters: {
      type: 'object',
      properties: {
        expression: {
          type: 'string',
          enum: ['neutral', 'happy', 'sad', 'surprised', 'sleepy', 'curious'],
        },
      },
      required: ['expression'],
    },
  },
  {
    type: 'function',
    name: 'look',
    description: 'Look in a direction. x is -1 left to 1 right. y is -1 up to 1 down.',
    parameters: {
      type: 'object',
      properties: {
        x: { type: 'number' },
        y: { type: 'number' },
      },
      required: ['x', 'y'],
    },
  },
  {
    type: 'function',
    name: 'move_neck',
    description: 'Move the neck. yaw -75 to 75 degrees, pitch -35 to 40 degrees, ms 120 to 3000.',
    parameters: {
      type: 'object',
      properties: {
        yaw: { type: 'number' },
        pitch: { type: 'number' },
        ms: { type: 'number' },
      },
      required: ['yaw', 'pitch'],
    },
  },
  {
    type: 'function',
    name: 'move_robot',
    description:
      'Drive the base for a short moment. linear -0.35 to 0.35 m/s, angular -1 to 1 rad/s, ms 120 to 1600.',
    parameters: {
      type: 'object',
      properties: {
        linear: { type: 'number' },
        angular: { type: 'number' },
        ms: { type: 'number' },
      },
      required: ['linear', 'angular'],
    },
  },
  {
    type: 'function',
    name: 'play_sound',
    description:
      'Play a local library sound by id, such as cute.chime, greeting.hello, laughter.giggle, or effect.pop.',
    parameters: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id'],
    },
  },
  {
    type: 'function',
    name: 'play_music',
    description: 'Play a local music track by id. Currently music.soft.',
    parameters: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id'],
    },
  },
  {
    type: 'function',
    name: 'dance',
    description: 'Start a local dance routine: soft-sway or little-bounce.',
    parameters: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id'],
    },
  },
  {
    type: 'function',
    name: 'remember',
    description: 'Store a short personal memory, at most 280 characters.',
    parameters: {
      type: 'object',
      properties: { content: { type: 'string' } },
      required: ['content'],
    },
  },
  {
    type: 'function',
    name: 'stop',
    description: 'Stop the current dance, music, and drive. This is not an emergency stop.',
    parameters: { type: 'object', properties: {} },
  },
  {
    type: 'function',
    name: 'emergency_stop',
    description: 'Immediately stop all motion and sound.',
    parameters: { type: 'object', properties: {} },
  },
  {
    type: 'function',
    name: 'set_manual',
    description: 'Enable or disable manual control. Manual control blocks autonomous motion.',
    parameters: {
      type: 'object',
      properties: { enabled: { type: 'boolean' } },
      required: ['enabled'],
    },
  },
] as const;
