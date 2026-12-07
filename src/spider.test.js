/**
 * @jest-environment jsdom
 */

jest.mock("d3", () => {
  const d3State = {
    cellClickHandler: null,
    selectedMap: {},
    selectAllCalls: [],
  };

  const chainable = (selector) => {
    let isHidden = false;
    const obj = {
      _selector: selector,
      _styles: {},
    };
    const methods = [
      "attr",
      "text",
      "append",
      "on",
      "data",
      "enter",
      "curve",
      "call",
      "remove",
      "select",
      "selectAll",
    ];
    methods.forEach((m) => {
      obj[m] = jest.fn(() => obj);
    });
    obj.style = jest.fn((k, v) => {
      if (v !== undefined) {
        obj._styles[k] = v;
      }
      return obj;
    });
    obj.classed = jest.fn((cls, val) => {
      if (typeof val === "function") {
        isHidden = Boolean(val.call(obj));
        return obj;
      }
      if (val !== undefined) {
        isHidden = Boolean(val);
        return obj;
      }
      return isHidden;
    });
    obj.node = jest.fn(() => ({
      getBBox: () => ({ width: 100, height: 100 }),
      getComputedTextLength: () => 50,
      getAttribute: () => "v1",
    }));
    obj.nodes = jest.fn(() => []);
    return obj;
  };

  const selectMock = jest.fn((sel) => {
    const key = typeof sel === "string" ? sel : "__element__";
    if (!d3State.selectedMap[key]) {
      d3State.selectedMap[key] = chainable(key);
    }
    return d3State.selectedMap[key];
  });

  const selectAllMock = jest.fn((sel) => {
    d3State.selectAllCalls.push(sel);
    if (typeof sel === "string" && sel.startsWith("#v")) {
      const wrapperKey = `g.radarWrapper${sel}`;
      if (!d3State.selectedMap[wrapperKey]) {
        d3State.selectedMap[wrapperKey] = chainable(wrapperKey);
      }
      return d3State.selectedMap[wrapperKey];
    }
    return chainable(sel);
  });

  return {
    __d3State: d3State,
    scaleLinear: jest.fn(() => {
      const fn = jest.fn(() => 1);
      fn.domain = jest.fn().mockReturnThis();
      fn.range = jest.fn().mockReturnThis();
      return fn;
    }),
    max: jest.fn((arr, accessor) => 100),
    format: jest.fn(() => jest.fn(() => "10")),
    scaleOrdinal: jest.fn(() => {
      const fn = jest.fn(() => "#123456");
      fn.domain = jest.fn().mockReturnThis();
      fn.range = jest.fn().mockReturnThis();
      return fn;
    }),
    schemeCategory10: [],
    select: selectMock,
    selectAll: selectAllMock,
    lineRadial: jest.fn(() => {
      const fn = jest.fn(() => "M0,0");
      fn.angle = jest.fn().mockReturnThis();
      fn.radius = jest.fn().mockReturnThis();
      fn.curve = jest.fn().mockReturnThis();
      return fn;
    }),
    curveCardinalClosed: "curveCardinalClosed",
    symbol: jest.fn(() => ({
      type: jest.fn().mockReturnThis(),
      size: jest.fn().mockReturnThis(),
    })),
    symbolCircle: "symbolCircle",
    range: jest.fn(() => ({ reverse: jest.fn(() => [1, 2, 3]) })),
  };
});

jest.mock("d3-svg-legend", () => {
  const legendState = { cellClickHandler: null };
  return {
    __legendState: legendState,
    legendColor: jest.fn(() => {
      const api = {
        shape: jest.fn().mockReturnThis(),
        shapePadding: jest.fn().mockReturnThis(),
        scale: jest.fn().mockReturnThis(),
        orient: jest.fn().mockReturnThis(),
        on: jest.fn((eventName, handler) => {
          if (eventName === "cellclick") {
            legendState.cellClickHandler = handler;
          }
          return api;
        }),
      };
      return api;
    }),
  };
});

describe("Spider chart", () => {
  let visObject;

  beforeAll(() => {
    global.looker = {
      plugins: {
        visualizations: {
          add: jest.fn((vis) => {
            visObject = vis;
          }),
        },
      },
    };

    global.LookerCharts = {
      Utils: {
        textForCell: jest.fn((render) => (render ? render.value : "")),
        openDrillMenu: jest.fn(),
      },
    };

    require("./spider.js");
  });

  afterAll(() => {
    delete global.looker;
    delete global.LookerCharts;
  });

  it("registers the visualization with looker", () => {
    expect(global.looker.plugins.visualizations.add).toHaveBeenCalled();
    expect(visObject).toBeDefined();
  });

  it("creates the initial DOM element in create()", () => {
    const elem = document.createElement("div");
    visObject.create(elem, {});
    expect(elem.innerHTML).toContain('id="vis"');
  });

  it('renders a "No Results" message for empty data and calls doneRendering', () => {
    const doneRendering = jest.fn();
    visObject.addError = jest.fn();

    document.body.innerHTML = '<div id="vis"></div>';

    visObject.updateAsync.call(
      { addError: visObject.addError, clearErrors: jest.fn() },
      [],
      document.getElementById("vis"),
      {},
      {},
      {},
      doneRendering
    );

    expect(visObject.addError).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "No results.",
      })
    );
    expect(doneRendering).toHaveBeenCalled();
  });

  it("handles error when fewer than 3 measures are provided and calls doneRendering", () => {
    const doneRendering = jest.fn();
    const addError = jest.fn();
    const clearErrors = jest.fn();

    const mockData = [
      { m1: { value: 10 }, m2: { value: 20 }, dim: { value: "A" } },
    ];
    const mockQueryResponse = {
      fields: {
        dimensions: [{ name: "dim" }],
        dimension_like: [{ name: "dim" }],
        measure_like: [
          { name: "m1", label: "Measure 1" },
          { name: "m2", label: "Measure 2" },
        ],
      },
    };

    const container = document.createElement("div");

    visObject.updateAsync.call(
      { addError, clearErrors, trigger: jest.fn() },
      mockData,
      container,
      { levels: 3 },
      mockQueryResponse,
      {},
      doneRendering
    );

    expect(addError).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Multiple measures only.",
      })
    );
    expect(doneRendering).toHaveBeenCalled();
  });

  it("renders correctly with valid unpivoted dataset with numeric series labels and calls doneRendering", () => {
    const doneRendering = jest.fn();
    const addError = jest.fn();
    const clearErrors = jest.fn();
    const trigger = jest.fn();

    const mockData = [
      {
        m1: { value: 10 },
        m2: { value: 20 },
        m3: { value: 30 },
        dim: { value: 2024 },
      },
    ];
    const mockQueryResponse = {
      fields: {
        dimensions: [{ name: "dim" }],
        dimension_like: [{ name: "dim" }],
        measure_like: [
          { name: "m1", label: "Measure 1" },
          { name: "m2", label: "Measure 2" },
          { name: "m3", label: "Measure 3" },
        ],
      },
    };

    const container = document.createElement("div");
    Object.defineProperty(container, "clientWidth", {
      value: 500,
      configurable: true,
    });
    Object.defineProperty(container, "clientHeight", {
      value: 500,
      configurable: true,
    });

    visObject.updateAsync.call(
      { addError, clearErrors, trigger },
      mockData,
      container,
      { levels: 3, rounded_strokes: true },
      mockQueryResponse,
      {},
      doneRendering
    );

    expect(doneRendering).toHaveBeenCalled();
  });

  it('does not create a nested duplicate #vis container when element already has id="vis"', () => {
    const elem = document.createElement("div");
    elem.id = "vis";
    visObject.create(elem, {});
    expect(elem.querySelector("#vis")).toBeNull();
    expect(elem.style.height).toBe("100%");
  });

  it("registers boolean Plot options with native boolean type and coerces legacy string values", () => {
    const doneRendering = jest.fn();
    const addError = jest.fn();
    const clearErrors = jest.fn();
    const trigger = jest.fn();

    const mockData = [
      {
        m1: { value: 10 },
        m2: { value: 20 },
        m3: { value: 30 },
        m4: { value: 40 },
        dim: { value: "Alpha" },
      },
    ];
    const mockQueryResponse = {
      fields: {
        dimensions: [{ name: "dim" }],
        dimension_like: [{ name: "dim" }],
        measure_like: [
          { name: "m1", label: "Measure 1" },
          { name: "m2", label: "Measure 2" },
          { name: "m3", label: "Measure 3" },
          { name: "m4", label: "Measure 4" },
        ],
      },
    };

    const container = document.createElement("div");
    container.id = "vis";

    // Legacy string "false" must NOT trigger symmetric negatives error on 4 measures
    visObject.updateAsync.call(
      { addError, clearErrors, trigger },
      mockData,
      container,
      {
        levels: 3,
        rounded_strokes: "false",
        independent: "false",
        labelScale: "false",
        negatives: "false",
      },
      mockQueryResponse,
      {},
      doneRendering
    );

    expect(addError).not.toHaveBeenCalled();
    expect(trigger).toHaveBeenCalledWith(
      "registerOptions",
      expect.objectContaining({
        rounded_strokes: expect.objectContaining({
          type: "boolean",
          default: true,
        }),
        independent: expect.objectContaining({
          type: "boolean",
          default: false,
        }),
        labelScale: expect.objectContaining({
          type: "boolean",
          default: true,
        }),
        negatives: expect.objectContaining({
          type: "boolean",
          default: false,
        }),
      })
    );

    const registeredOpts = trigger.mock.calls[0][1];
    ["rounded_strokes", "independent", "labelScale", "negatives"].forEach(
      (key) => {
        expect(registeredOpts[key].display).toBeUndefined();
        expect(registeredOpts[key].values).toBeUndefined();
      }
    );

    // Legacy string "true" MUST trigger symmetric negatives error on 4 measures
    visObject.updateAsync.call(
      { addError, clearErrors, trigger },
      mockData,
      container,
      { levels: 3, negatives: "true" },
      mockQueryResponse,
      {},
      doneRendering
    );
    expect(addError).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Can't display negatives with symmetric axes.",
      })
    );

    // Whitespace-padded string " true " / " false " and blank "   " coerce cleanly
    addError.mockClear();
    visObject.updateAsync.call(
      { addError, clearErrors, trigger },
      mockData,
      container,
      { levels: 3, negatives: " false ", rounded_strokes: "   " },
      mockQueryResponse,
      {},
      doneRendering
    );
    expect(addError).not.toHaveBeenCalled();

    visObject.updateAsync.call(
      { addError, clearErrors, trigger },
      mockData,
      container,
      { levels: 3, negatives: " true " },
      mockQueryResponse,
      {},
      doneRendering
    );
    expect(addError).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Can't display negatives with symmetric axes.",
      })
    );
  });

  it("toggles series visibility on legend cellclick when D3 v7 passes MouseEvent as first arg", () => {
    const d3 = require("d3");
    const { __legendState } = require("d3-svg-legend");
    d3.__d3State.selectedMap = {};
    d3.__d3State.selectAllCalls = [];

    const doneRendering = jest.fn();
    const trigger = jest.fn();
    const mockData = [
      {
        m1: { value: 10 },
        m2: { value: 20 },
        m3: { value: 30 },
        dim: { value: "MQT" },
      },
    ];
    const mockQueryResponse = {
      fields: {
        dimensions: [{ name: "dim" }],
        dimension_like: [{ name: "dim" }],
        measure_like: [
          { name: "m1", label: "Measure 1" },
          { name: "m2", label: "Measure 2" },
          { name: "m3", label: "Measure 3" },
        ],
      },
    };
    const container = document.createElement("div");
    container.id = "vis";

    visObject.updateAsync.call(
      { addError: jest.fn(), clearErrors: jest.fn(), trigger },
      mockData,
      container,
      { levels: 3 },
      mockQueryResponse,
      {},
      doneRendering
    );

    expect(typeof __legendState.cellClickHandler).toBe("function");

    const cellNode = { __data__: "MQT", textContent: "MQT" };
    // Simulate d3-svg-legend@2.25.6 under D3 v7: arg0 is MouseEvent, arg1 is undefined
    __legendState.cellClickHandler.call(cellNode, { type: "click" }, undefined);

    const wrapperSel = d3.__d3State.selectedMap["g.radarWrapper#vMQT"];
    const cellSel = d3.__d3State.selectedMap["__element__"];
    expect(wrapperSel._styles.opacity).toBe("0");
    expect(wrapperSel._styles["pointer-events"]).toBe("none");
    expect(cellSel._styles.opacity).toBe(".2");

    // Second click restores visibility
    __legendState.cellClickHandler.call(cellNode, { type: "click" }, undefined);
    expect(wrapperSel._styles.opacity).toBe("1");
    expect(wrapperSel._styles["pointer-events"]).toBeNull();
    expect(cellSel._styles.opacity).toBe("1");
  });

  it("preserves all pivoted series in moreData when rendering multiple pivot columns", () => {
    const doneRendering = jest.fn();
    const addError = jest.fn();
    const trigger = jest.fn();

    const mockData = [
      {
        m1: {
          North: { value: 10 },
          South: { value: 25 },
        },
        m2: {
          North: { value: 20 },
          South: { value: 15 },
        },
        m3: {
          North: { value: 30 },
          South: { value: 35 },
        },
      },
    ];
    const mockQueryResponse = {
      pivots: [{ key: "North" }, { key: "South" }],
      fields: {
        dimensions: [],
        dimension_like: [],
        measure_like: [
          { name: "m1", label: "Measure 1" },
          { name: "m2", label: "Measure 2" },
          { name: "m3", label: "Measure 3" },
        ],
      },
    };
    const container = document.createElement("div");
    container.id = "vis";

    visObject.updateAsync.call(
      { addError, clearErrors: jest.fn(), trigger },
      mockData,
      container,
      { levels: 3 },
      mockQueryResponse,
      {},
      doneRendering
    );

    expect(addError).not.toHaveBeenCalled();
    expect(trigger).toHaveBeenCalledWith(
      "registerOptions",
      expect.objectContaining({
        North_color: expect.any(Object),
        South_color: expect.any(Object),
      })
    );
    expect(doneRendering).toHaveBeenCalled();
  });

  it("uses datum (not numeric index) on legend cellclick for D3 v4/v5 (d, i) callbacks", () => {
    const d3 = require("d3");
    const { __legendState } = require("d3-svg-legend");
    d3.__d3State.selectedMap = {};
    d3.__d3State.selectAllCalls = [];

    const doneRendering = jest.fn();
    const mockData = [
      {
        m1: { value: 10 },
        m2: { value: 20 },
        m3: { value: 30 },
        dim: { value: "MQT" },
      },
    ];
    const mockQueryResponse = {
      fields: {
        dimensions: [{ name: "dim" }],
        dimension_like: [{ name: "dim" }],
        measure_like: [
          { name: "m1", label: "Measure 1" },
          { name: "m2", label: "Measure 2" },
          { name: "m3", label: "Measure 3" },
        ],
      },
    };
    const container = document.createElement("div");
    container.id = "vis";

    visObject.updateAsync.call(
      { addError: jest.fn(), clearErrors: jest.fn(), trigger: jest.fn() },
      mockData,
      container,
      { levels: 3 },
      mockQueryResponse,
      {},
      doneRendering
    );

    const cellNode = { __data__: "MQT", textContent: "MQT" };
    // Simulate D3 v4/v5 (d, i): arg0 is string datum, arg1 is numeric index 0
    __legendState.cellClickHandler.call(cellNode, "MQT", 0);

    expect(
      d3.__d3State.selectedMap["g.radarWrapper#vMQT"]._styles.opacity
    ).toBe("0");
    expect(d3.__d3State.selectedMap["g.radarWrapper#v0"]).toBeUndefined();
  });

  it("handles measure_like entries missing both label_short and label without throwing", () => {
    const doneRendering = jest.fn();
    const addError = jest.fn();
    const trigger = jest.fn();

    const mockData = [
      {
        m1: { North: { value: 10 } },
        m2: { North: { value: 20 } },
        m3: { North: { value: 30 } },
      },
    ];
    const mockQueryResponse = {
      pivots: [{ key: "North" }],
      fields: {
        dimensions: [],
        dimension_like: [],
        measure_like: [
          { name: "m1" },
          { name: "m2", label: null },
          { name: "m3", label_short: "  M3  " },
        ],
      },
    };
    const container = document.createElement("div");
    container.id = "vis";

    visObject.updateAsync.call(
      { addError, clearErrors: jest.fn(), trigger },
      mockData,
      container,
      { levels: 3 },
      mockQueryResponse,
      {},
      doneRendering
    );

    expect(addError).not.toHaveBeenCalled();
    expect(doneRendering).toHaveBeenCalled();
  });

  it("falls back through trimmed label_short, label, and name to avoid axis collisions under independent scaling", () => {
    const d3 = require("d3");
    d3.scaleLinear.mockClear();

    const doneRendering = jest.fn();
    const addError = jest.fn();
    const trigger = jest.fn();

    const mockData = [
      {
        m1: { value: 10 },
        m2: { value: 50 },
        m3: { value: 200 },
        dim: { value: "SeriesA" },
      },
    ];
    const mockQueryResponse = {
      fields: {
        dimensions: [{ name: "dim" }],
        dimension_like: [{ name: "dim" }],
        measure_like: [
          { name: "m1", label_short: "   ", label: "  Label One  " },
          { name: "m2", label_short: "", label: "   " },
          { name: "m3" },
        ],
      },
    };
    const container = document.createElement("div");
    container.id = "vis";

    visObject.updateAsync.call(
      { addError, clearErrors: jest.fn(), trigger },
      mockData,
      container,
      { levels: 3, independent: true },
      mockQueryResponse,
      {},
      doneRendering
    );

    expect(addError).not.toHaveBeenCalled();
    expect(doneRendering).toHaveBeenCalled();

    const scaleDomains = d3.scaleLinear.mock.results.map(
      (res) => res.value.domain.mock.calls[0][0]
    );
    expect(scaleDomains).toEqual([
      [0, 10],
      [0, 50],
      [0, 200],
    ]);
  });
});
