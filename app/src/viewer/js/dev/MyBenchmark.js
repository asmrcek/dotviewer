
////////////////////////////////////////////////////////////////////////////////

const MyBenchmark = function()
{
  this.start = -1;

  const _this = this;

  this.startBenchmark = function()
  {
    _this.start = performance.now();
  };

  this.getCurrent = function()
  {
    return performance.now - _this.start;
  };
};

////////////////////////////////////////////////////////////////////////////////

export {MyBenchmark};
