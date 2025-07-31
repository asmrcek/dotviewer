expect.extend({
  toEqualVector(received, argument) {

    function toBeCloseTo (actual, expected, precision = 2)
    {
      return Math.abs(expected - actual) < Math.pow(10, -precision) / 2;
    }

    const pass = toBeCloseTo(received.x, argument.x) && toBeCloseTo(received.y, argument.y);

    if (pass)
    {
      return {
        message: () =>
          `received (${received.toArray()}) vector equal to expected (${argument.toArray()})`,
        pass: true,
      };
    }
    else
    {
      return {
        message: () => `received (${received.toArray()}) vector not equal to expected (${argument.toArray()})`,
        pass: false,
      };
    }
  },
});
