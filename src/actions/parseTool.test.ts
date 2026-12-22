import { describe, expect, it } from 'vitest';
import { parseToolCall } from './parseTool';
import { validateAction } from './validate';

describe('parseToolCall', () => {
  it('parses valid tool calls', () => {
    expect(parseToolCall('set_expression', '{"expression":"curious"}')).toEqual({
      type: 'expression',
      expression: 'curious',
    });
    expect(parseToolCall('look', '{"x":-0.5,"y":0.2}')).toEqual({
      type: 'look',
      gaze: { x: -0.5, y: 0.2 },
    });
    expect(parseToolCall('move_neck', '{"yaw":20,"pitch":5,"ms":600}')).toEqual({
      type: 'neck',
      yaw: 20,
      pitch: 5,
      ms: 600,
    });
    expect(parseToolCall('emergency_stop', '')).toEqual({ type: 'estop' });
  });

  it('returns null for malformed or unknown calls', () => {
    expect(parseToolCall('set_expression', '{bad json')).toBeNull();
    expect(parseToolCall('unknown', '{}')).toBeNull();
    expect(parseToolCall('look', '{"x":"left","y":0}')).toBeNull();
  });

  it('feeds into validation for physical limits', () => {
    const action = parseToolCall('move_robot', '{"linear":5,"angular":0}');
    expect(action).not.toBeNull();
    if (action) expect(validateAction(action).ok).toBe(false);
  });
});
