// © 2019 Google LLC.  All rights reserved.
//
// This software is subject to the Google Cloud Terms of Service, as
// modified by the "General Software Terms" of the Google Cloud Service Specific Terms, available at: https://cloud.google.com/terms/service-terms.

/**
 * Welcome to the Looker Visualization Builder! Please refer to the following resources
 * to help you write your visualization:
 *  - API Documentation - https://github.com/looker/custom_visualizations_v2/blob/master/docs/api_reference.md
 *  - Example Visualizations - https://github.com/looker/custom_visualizations_v2/tree/master/src/examples
 **/
import {
  scaleLinear,
  max,
  format,
  select,
  range,
  svg,
  selectAll,
  scaleOrdinal,
  schemeCategory10,
  lineRadial,
  symbol,
  symbolCircle,
} from "d3";
import * as d3 from "d3";
import { legendColor } from "d3-svg-legend";

function RadarChart(
  id,
  data,
  options,
  moreData,
  colorSeries,
  originalData,
  axes,
  doneRendering
) {
  let cfg = {
    w: 600, //Width of the circle
    h: 600, //Height of the circle
    margin: { top: 20, right: 20, bottom: 20, left: 20 }, //The margins of the SVG
    levels: 3, //How many levels or inner circles should there be drawn
    maxValue: 0, //What is the value that the biggest circle will represent
    labelFactor: 1.325, //How much farther than the radius of the outer circle should the labels be placed
    wrapWidth: 60, //The number of pixels after which a label needs to be given a new line
    opacityArea: 0.15, //The opacity of the area of the blob
    dotRadius: 5, //The size of the colored circles of each blog
    opacityCircles: 0.15, //The opacity of the circles of each blob
    strokeWidth: 2, //The width of the stroke around each blob
    roundStrokes: true, //If true the area and stroke will follow a round path (cardinal-closed)
    color: scaleOrdinal(schemeCategory10), //Color function
    legendSide: "left", //Side legend appears
    glow: 2, //value controlling glow strength
    negatives: true, //allow negatives to be plotted?
    axisColor: "#CDCDCD", //color of the axis grid lines
    backgroundColor: "#CDCDCD", //background color of chart
    negativeR: 0.81, //scalar dictating negative axis length
    independent: true, //decouple axes?
    axisFont: 2, //font of the axis labels
    scaleFont: 1, //font of the scale
    legendPad: 10, //separation between legend items
    legendFont: 0.8, //font of legend items
    domainMax: null,
    labelScale: true,
    labelFine: 1.2,
  };

  //Put all of the options into a variable called cfg
  if ("undefined" !== typeof options) {
    for (let i in options) {
      if ("undefined" !== typeof options[i]) {
        cfg[i] = options[i];
      }
    } //for i
  } //if

  //If the supplied maxValue is smaller than the actual one, replace by the max in the data
  let maxValue = cfg.domainMax
    ? Math.max(
        cfg.domainMax,
        max(data, function (i) {
          return max(
            i.map(function (o) {
              return o.value;
            })
          );
        })
      )
    : max(data, function (i) {
        return max(
          i.map(function (o) {
            return o.value;
          })
        );
      });
  let deterSide = Math.min(cfg.w, cfg.h);
  let allAxis = data[0].map(function (i, j) {
    return i.axis;
  }); //Names of each axis
  let total = allAxis.length, //The number of different axes
    radius = Math.min(
      deterSide * 0.35,
      cfg.legendSide === "center" ? deterSide * 0.3 : deterSide * 0.45
    ), //Radius of the outermost circle
    Format = format(",.0f"), //Label formatting
    angleSlice = (Math.PI * 2) / total; //The width in radians of each "slice"

  //Scale for the radius
  let rScale = [];
  let axesMax = [];
  if (cfg.independent) {
    data.forEach(function (d) {
      d.forEach(function (i) {
        if (!(i.axis in axesMax)) {
          axesMax[i.axis] = Math.abs(i.value);
        } else if (Math.abs(i.value) > axesMax[i.axis]) {
          axesMax[i.axis] = Math.abs(i.value);
        }
      });
    });
    allAxis.map(function (d) {
      rScale.push(scaleLinear().range([0, radius]).domain([0, axesMax[d]]));
    });
    maxValue = [];
    allAxis.map(function (d) {
      maxValue.push(axesMax[d]);
    });
  } else {
    let maxValues = cfg.domainMax
      ? Math.max(
          cfg.domainMax,
          max(data, function (i) {
            return max(
              i.map(function (o) {
                return o.value;
              })
            );
          })
        )
      : max(data, function (i) {
          return max(
            i.map(function (o) {
              return o.value;
            })
          );
        });
    allAxis.map(function (d) {
      rScale.push(scaleLinear().range([0, radius]).domain([0, maxValue]));
    });
    maxValue = [];
    allAxis.map(function (d) {
      maxValue.push(maxValues);
    });
  }

  /////////////////////////////////////////////////////////
  //////////// Create the container SVG and g /////////////
  /////////////////////////////////////////////////////////

  //Remove whatever chart with the same id/class was present before
  select(id).select("svg").remove();
  //Initiate the radar chart SVG
  let _svg = select(id)
    .append("svg")
    .attr(
      "font-family",
      `"Open Sans", "Noto Sans JP", "Noto Sans CJK KR", sans-serif`
    )
    .attr("width", cfg.w)
    .attr("height", cfg.h + cfg.margin.bottom)
    .attr("class", "radar" + id);
  //Append a g element
  let moveH =
    cfg.legendSide === "center"
      ? cfg.h / 2 - cfg.margin.top
      : cfg.h / 2 + cfg.margin.top;
  let g = _svg
    .append("g")
    .attr("transform", "translate(" + cfg.w / 2 + "," + moveH + ")");

  /////////////////////////////////////////////////////////
  ////////// Glow filter for some extra pizzazz ///////////
  /////////////////////////////////////////////////////////

  //Filter for the outside glow
  let filter = g.append("defs").append("filter").attr("id", "glow"),
    feGaussianBlur = filter
      .append("feGaussianBlur")
      .attr("stdDeviation", `${cfg.glow}`)
      .attr("result", "coloredBlur"),
    feMerge = filter.append("feMerge"),
    feMergeNode_1 = feMerge.append("feMergeNode").attr("in", "coloredBlur"),
    feMergeNode_2 = feMerge.append("feMergeNode").attr("in", "SourceGraphic");

  /////////////////////////////////////////////////////////
  /////////////// Draw the Circular grid //////////////////
  /////////////////////////////////////////////////////////

  //Wrapper for the grid & axes
  let axisGrid = g.append("g").attr("class", "axisWrapper");

  //Text indicating at what % each level is
  if (cfg.independent) {
    let axisLabelData = [];
    allAxis.forEach(function (d, i) {
      range(1, cfg.levels + 1)
        .reverse()
        .forEach(function (dd, ii) {
          axisLabelData.push({ d: d, i: i, dd: dd, ii: ii });
        });
    });

    axisGrid
      .selectAll(".axisLabel.independent")
      .data(axisLabelData)
      .enter()
      .append("text")
      .attr("class", "axisLabel independent")
      .attr("x", function (data) {
        return (
          (data.dd / cfg.levels) *
          radius *
          Math.cos(angleSlice * data.i - Math.PI / 2)
        );
      })
      .attr("y", function (data) {
        return (
          (data.dd / cfg.levels) *
          radius *
          Math.sin(angleSlice * data.i - Math.PI / 2)
        );
      })
      .attr("dy", "0.35em")
      .style("font-size", `${cfg.labelScale ? cfg.scaleFont : 0}px`)
      .style("font-weight", "900")
      .style("z-index", 10)
      .attr("fill", cfg.axisColor)
      .text(function (data) {
        return Format((maxValue[data.i] * data.dd) / cfg.levels);
      });
  } else {
    axisGrid
      .selectAll(".axisLabel")
      .data(range(1, cfg.levels + 1).reverse())
      .enter()
      .append("text")
      .attr("class", "axisLabel")
      .attr("x", 4)
      .attr("y", function (d) {
        return (-d * radius) / cfg.levels;
      })
      .attr("dy", "0.4em")
      .style("font-size", `${cfg.labelScale ? cfg.scaleFont : 0}px`)
      .style("font-weight", "900")
      .style("z-index", 10)
      .attr("fill", cfg.axisColor)
      .text(function (d) {
        return Format((maxValue[0] * d) / cfg.levels);
      });
  }
  /////////////////////////////////////////////////////////
  //////////////////// Draw the axes //////////////////////
  /////////////////////////////////////////////////////////
  let negativeR = 1;
  if (cfg.roundStrokes) {
    negativeR = 1;
  } else if (total == 3) {
    negativeR = 0.5;
  } else if (total == 5) {
    negativeR = 0.81;
  } else if (total == 7) {
    negativeR = 0.9;
  } else if (total == 9) {
    negativeR = 0.94;
  } else if (total == 11) {
    negativeR = 0.96;
  }
  //Create the straight lines radiating outward from the center
  let axis = axisGrid
    .selectAll(".axis")
    .data(allAxis)
    .enter()
    .append("g")
    .attr("class", "axis");
  //Append the lines
  axis
    .append("line")
    .attr("x1", function (d, i) {
      if (cfg.roundStrokes) {
        if (cfg.negatives) {
          return (
            rScale[i](maxValue[i] * -1) * Math.cos(angleSlice * i - Math.PI / 2)
          );
        } else {
          return 0;
        }
      } else {
        if (cfg.negatives) {
          return (
            rScale[i](maxValue[i] * -negativeR) *
            Math.cos(angleSlice * i - Math.PI / 2)
          );
        } else {
          return 0;
        }
      }
    })
    .attr("y1", function (d, i) {
      if (cfg.roundStrokes) {
        if (cfg.negatives) {
          return (
            rScale[i](maxValue[i] * -1) * Math.sin(angleSlice * i - Math.PI / 2)
          );
        } else {
          return 0;
        }
      } else {
        if (cfg.negatives) {
          return (
            rScale[i](maxValue[i] * -negativeR) *
            Math.sin(angleSlice * i - Math.PI / 2)
          );
        } else {
          return 0;
        }
      }
    })
    .attr("x2", function (d, i) {
      return (
        rScale[i](maxValue[i] * 1.0) * Math.cos(angleSlice * i - Math.PI / 2)
      );
    })
    .attr("y2", function (d, i) {
      return (
        rScale[i](maxValue[i] * 1.0) * Math.sin(angleSlice * i - Math.PI / 2)
      );
    })
    .attr("class", "line")
    .style("stroke", function (d, i) {
      return cfg.axisColor;
    })
    .style("stroke-width", "2px");

  //Append the labels at each axis
  axis
    .append("text")
    .attr("class", "legend")
    .style("font-size", `${cfg.axisFont}px`)
    .style("font-weight", "549")
    .attr("text-anchor", "middle")
    .style("fill", "rgb(102, 102, 102)")
    .attr("dy", "1em")
    .attr("x", function (d, i) {
      return (
        rScale[i](maxValue[i] * cfg.labelFactor) *
        Math.cos(angleSlice * i - Math.PI / 2)
      );
    })
    .attr("y", function (d, i) {
      return (
        rScale[i](maxValue[i] * cfg.labelFactor) *
          Math.sin(angleSlice * i - Math.PI / 2) -
        cfg.labelFine
      );
    })
    .text(function (d) {
      return d;
    })
    .call(wrap, cfg.wrapWidth);

  let levels = [];
  let s;

  //Draw the background circles
  if (cfg.roundStrokes) {
    axisGrid
      .selectAll(".levels")
      .data(range(1, cfg.levels + 1).reverse())
      .enter()
      .append("circle")
      .attr("class", "gridCircle")
      .attr("r", function (d, i) {
        return (radius / cfg.levels) * d;
      })
      .style("fill", function (d, i) {
        return cfg.backgroundColor;
      })
      .style("stroke", function (d, i) {
        return cfg.axisColor;
      })
      .style("fill-opacity", cfg.opacityCircles)
      .style("filter", "url(#glow)");
  } else {
    levels = [];
    let labels = axisGrid.selectAll(".axisLabel").nodes();

    const getSetForRadius = (r) => {
      let set = [];
      for (let i = 0; i < total; i++) {
        let tempx = r * Math.cos(angleSlice * i - (Math.PI * 3) / 2);
        let tempy = r * Math.sin(angleSlice * i - (Math.PI * 3) / 2);
        set.push({ x: tempx, y: tempy });
      }
      return set;
    };

    let labelsToProcess = cfg.independent
      ? labels.slice(0, labels.length / total)
      : labels;

    labelsToProcess.forEach(function (node) {
      let r = parseInt(node.getAttribute("y"), 10);
      levels.push(getSetForRadius(r));
    });

    axisGrid
      .selectAll(".gridCircle.level-polygon")
      .data(levels)
      .enter()
      .append("polygon")
      .attr("class", "gridCircle level-polygon")
      .attr("points", function (d) {
        return d
          .map(function (p) {
            return [p.x, p.y].join(",");
          })
          .join(" ");
      })
      .style("fill", function (d, i) {
        return cfg.backgroundColor;
      })
      .style("stroke", function (d, i) {
        return cfg.axisColor;
      })
      .style("fill-opacity", cfg.opacityCircles)
      .style("filter", "url(#glow)");
  }

  /////////////////////////////////////////////////////////
  ///////////// Draw the radar chart blobs ////////////////
  /////////////////////////////////////////////////////////

  let radarLine = d3
    .lineRadial()
    .angle(function (d, i) {
      return i * angleSlice;
    })
    .radius(function (d, i) {
      return rScale[i](
        cfg.negatives
          ? d.value < 0
            ? d.value * 0.8
            : d.value
          : d.value < 0
          ? 0
          : d.value
      );
    });

  if (cfg.roundStrokes) {
    radarLine.curve(d3.curveCardinalClosed);
  }

  //Create a wrapper for the blobs
  let blobWrapper = g
    .selectAll(".radarWrapper")
    .data(data)
    .enter()
    .append("g")
    .attr("class", "radarWrapper")
    .attr("id", function (d, i) {
      return "v" + String(moreData[i].label).replace(/[^A-Z0-9]+/gi, "");
    });

  //Append the backgrounds
  blobWrapper
    .append("path")
    .attr("class", "radarArea")
    .attr("id", function (d, i) {
      return "v" + String(moreData[i].label).replace(/[^A-Z0-9]+/gi, "");
    })
    .attr("d", function (d, i) {
      return radarLine(data[i]);
    })
    .style("fill", function (d, i) {
      return cfg.color(i);
    })
    .style("fill-opacity", cfg.opacityArea)
    .on("mouseover", function (event, d) {
      //Dim all blobs
      selectAll(".radarArea")
        .transition()
        .duration(200)
        .style("fill-opacity", 0.1);
      //Bring back the hovered over blob
      select(this).transition().duration(200).style("fill-opacity", 0.7);
    })
    .on("mouseout", function (event, d) {
      //Bring back all blobs
      selectAll(".radarArea")
        .transition()
        .duration(200)
        .style("fill-opacity", cfg.opacityArea);
    });

  //Create the outlines
  blobWrapper
    .append("path")
    .attr("class", "radarStroke")
    .attr("d", function (d, i) {
      return radarLine(data[i]);
    })
    .style("stroke-width", cfg.strokeWidth + "px")
    .style("stroke", function (d, i) {
      return cfg.color(i);
    })
    .style("fill", "none")
    .style("filter", "url(#glow)");
  //Append the circles
  blobWrapper
    .selectAll(".radarCircle")
    .data(function (d, i) {
      return d;
    })
    .enter()
    .append("circle")
    .attr("class", "radarCircle")
    .attr("r", cfg.dotRadius)
    .attr("cx", function (d, i) {
      return (
        rScale[i](
          cfg.negatives
            ? d.value < 0
              ? d.value * cfg.negativeR
              : d.value
            : d.value < 0
            ? 0
            : d.value
        ) * Math.cos(angleSlice * i - Math.PI / 2)
      );
    })
    .attr("cy", function (d, i) {
      return (
        rScale[i](
          cfg.negatives
            ? d.value < 0
              ? d.value * cfg.negativeR
              : d.value
            : d.value < 0
            ? 0
            : d.value
        ) * Math.sin(angleSlice * i - Math.PI / 2)
      );
    })
    .style("fill", function (d, i, j) {
      return cfg.color(j);
    })
    .style("fill-opacity", 1);

  /////////////////////////////////////////////////////////
  //////// Append invisible circles for tooltip ///////////
  /////////////////////////////////////////////////////////

  //Wrapper for the invisible circles on top
  let blobCircleWrapper = g
    .selectAll(".radarCircleWrapper")
    .data(data)
    .enter()
    .append("g")
    .attr("class", "radarCircleWrapper")
    .attr("child_id", function (d, i) {
      return "v" + String(moreData[i].label).replace(/[^A-Z0-9]+/gi, "");
    });

  //Append a set of invisible circles on top for the mouseover pop-up
  blobCircleWrapper
    .selectAll(".radarInvisibleCircle")
    .data(function (d, i) {
      return d;
    })
    .enter()
    .append("circle")
    .attr("class", "radarInvisibleCircle")
    .attr("series_id", function (d, i) {
      return this.parentNode.getAttribute("child_id");
    })
    .attr("r", cfg.dotRadius * 3)
    .attr("cx", function (d, i) {
      return (
        rScale[i](
          cfg.negatives
            ? d.value < 0
              ? d.value * cfg.negativeR
              : d.value
            : d.value < 0
            ? 0
            : d.value
        ) * Math.cos(angleSlice * i - Math.PI / 2)
      );
    })
    .attr("cy", function (d, i) {
      return (
        rScale[i](
          cfg.negatives
            ? d.value < 0
              ? d.value * cfg.negativeR
              : d.value
            : d.value < 0
            ? 0
            : d.value
        ) * Math.sin(angleSlice * i - Math.PI / 2)
      );
    })
    .style("fill", "none")
    .style("pointer-events", "all")
    .on("mouseover", function (event, d) {
      let newX = parseFloat(select(this).attr("cx")) - 10;
      let newY = parseFloat(select(this).attr("cy")) - 10;
      selectAll(".radarArea")
        .transition()
        .duration(200)
        .style("fill-opacity", 0.1);
      //Bring back the hovered over blob
      select(".radarArea#" + this.parentNode.getAttribute("child_id"))
        .transition()
        .duration(200)
        .style("fill-opacity", 0.7);
      let render = { value: d.rendered };
      tooltip
        .attr("x", newX)
        .attr("y", newY)
        .text(LookerCharts.Utils.textForCell(render))
        .transition()
        .duration(200)
        .style("pointer-events", "none")
        .style("opacity", 1);
    })
    .on("click", function (event, d) {
      LookerCharts.Utils.openDrillMenu({
        links: d.links,
        event: event,
      });
    })
    .on("mouseout", function (event, d) {
      tooltip.transition().duration(200).style("opacity", 0);
      selectAll(".radarArea")
        .transition()
        .duration(200)
        .style("fill-opacity", cfg.opacityArea);
    });
  //Set up the small tooltip for when you hover over a circle
  let tooltip = g.append("text").attr("class", "tooltip").style("opacity", 0);

  /////////////////////////////////////////////////////////
  ///////////// 				Legend-airy		  	 ////////////////
  /////////////////////////////////////////////////////////
  let style = document.createElement("style");
  style.type = "text/css";
  style.innerHTML =
    "g.radarWrapper.hidden { opacity: 0.0; } .legendCells .hidden { opacity: 0.2;text-align:center }";

  let ordinal = scaleOrdinal()
    .domain(moreData.map((d) => d.label))
    .range(moreData.map((d, i) => cfg.color(i)));
  let legx, legy, leg_orient, leg_pad;

  _svg = select("svg");
  if (cfg.legendSide === "left") {
    legx = 20;
    legy = 10;
    leg_orient = "vertical";
    leg_pad = cfg.legendPad + 0;
  } else if (cfg.legendSide === "right") {
    legx = Math.max(0, cfg.w - 120);
    legy = 20;
    leg_orient = "vertical";
    leg_pad = cfg.legendPad + 0;
  } else if (cfg.legendSide === "center") {
    legy = Math.max(0, cfg.h - 40);
    leg_orient = "horizontal";
    leg_pad = cfg.legendPad + 50;
  } else if (cfg.legendSide === "none") {
    legx = -100;
    legy = -150;
    leg_orient = "vertical";
    leg_pad = cfg.legendPad + 70;
  }

  _svg
    .append("g")
    .attr("class", "legendOrdinal")
    .style("font-size", `${cfg.legendFont}px`)
    .style("fill", "rgb(102, 102, 102)");

  let legendOrdinal = legendColor()
    .shape("path", symbol().type(symbolCircle).size(120))
    .shapePadding(leg_pad)
    .scale(ordinal)
    .orient(leg_orient)
    .on("cellclick", function (event, d) {
      const cellEl = this;
      const legendCell = select(cellEl);
      let val = "";
      const isD3v7Event =
        event &&
        typeof event === "object" &&
        (typeof event.preventDefault === "function" ||
          event.type !== undefined);
      if (isD3v7Event) {
        if (typeof d === "string" || typeof d === "number") {
          val = d;
        } else if (d && typeof d === "object" && d.data !== undefined) {
          val = d.data;
        }
      } else {
        if (typeof event === "string" || typeof event === "number") {
          val = event;
        } else if (
          event &&
          typeof event === "object" &&
          event.data !== undefined
        ) {
          val = event.data;
        }
      }
      if (val === "" && cellEl) {
        if (cellEl.__data__ !== undefined && cellEl.__data__ !== null) {
          val = cellEl.__data__;
        } else if (typeof cellEl.textContent === "string") {
          val = cellEl.textContent.trim();
        }
      }

      let points = String(val).replace(/[^A-Z0-9]+/gi, "");
      if (!points) {
        return;
      }

      toggleDataPoints(points);

      legendCell.classed("hidden", !legendCell.classed("hidden"));

      const seriesWrapper = select(`g.radarWrapper#v${points}`);
      const wrapperNode = seriesWrapper.node();
      const series_sel = wrapperNode
        ? seriesWrapper.classed("hidden")
        : legendCell.classed("hidden");

      if (series_sel) {
        seriesWrapper.style("opacity", "0").style("pointer-events", "none");
        selectAll(`[child_id="v${points}"]`).style("pointer-events", "none");
        selectAll(`[series_id="v${points}"]`).style("pointer-events", "none");
      } else {
        seriesWrapper.style("opacity", "1").style("pointer-events", null);
        selectAll(`[child_id="v${points}"]`).style("pointer-events", "all");
        selectAll(`[series_id="v${points}"]`).style("pointer-events", "all");
      }

      let legend_tru = legendCell.classed("hidden");
      legendCell.style("opacity", legend_tru ? ".2" : "1");
    });

  _svg.select(".legendOrdinal").call(legendOrdinal);
  _svg.selectAll(".legendCells .cell").style("cursor", "pointer");

  let legendNode = select(".legendCells").node();
  let legendWidth = 0;
  if (legendNode && typeof legendNode.getBBox === "function") {
    try {
      legendWidth = legendNode.getBBox().width;
    } catch (e) {
      legendWidth = 0;
    }
  }

  let wid;
  if (cfg.legendSide == "center") {
    wid = Math.max(0, cfg.w / 2 - legendWidth / 2 + cfg.margin.left);
    select(".legendOrdinal").attr("transform", function (d) {
      return `translate(${wid},${legy})`;
    });
  } else if (cfg.legendSide == "right") {
    wid = Math.max(0, cfg.w - legendWidth * 1.1);
    select(".legendOrdinal").attr("transform", function (d) {
      return `translate(${wid},${legy})`;
    });
  } else {
    select(".legendOrdinal").attr("transform", function (d) {
      return `translate(${legx},${legy})`;
    });
  }

  /////////////////////////////////////////////////////////
  /////////////////// Helper Function /////////////////////
  /////////////////////////////////////////////////////////

  //Taken from http://bl.ocks.org/mbostock/7555321
  //Wraps SVG text
  function wrap(text, width) {
    text.each(function () {
      let text = select(this),
        words = text.text().split(/\s+/).reverse(),
        word,
        line = [],
        lineNumber = 0,
        lineHeight = 1.4, // ems
        y = text.attr("y"),
        x = text.attr("x"),
        dy = parseFloat(text.attr("dy")),
        tspan = text
          .text(null)
          .append("tspan")
          .attr("x", x)
          .attr("y", y)
          .attr("dy", dy + "em");

      while ((word = words.pop())) {
        line.push(word);
        tspan.text(line.join(" "));
        let computedLen = 0;
        if (
          tspan.node() &&
          typeof tspan.node().getComputedTextLength === "function"
        ) {
          try {
            computedLen = tspan.node().getComputedTextLength();
          } catch (e) {
            computedLen = 0;
          }
        }
        if (computedLen > width) {
          line.pop();
          tspan.text(line.join(" "));
          line = [word];
          tspan = text
            .append("tspan")
            .attr("x", x)
            .attr("y", y)
            .attr("dy", ++lineNumber * lineHeight + dy + "em")
            .text(word);
        }
      }
    });
  } //wrap

  function toggleDataPoints(colorClass) {
    selectAll(`#v${colorClass}`).classed("hidden", function () {
      // toggle "hidden" class
      return !select(this).classed("hidden");
    });
  }
  doneRendering();
} //RadarChart
function parseBooleanOption(value, defaultValue) {
  if (value === undefined || value === null) {
    return defaultValue;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed === "") {
      return defaultValue;
    }
    return trimmed.toLowerCase() === "true";
  }
  return Boolean(value);
}

function resolveMeasureLabel(d) {
  if (!d) {
    return "";
  }
  const candidates = [d["label_short"], d["label"], d["name"]];
  for (const candidate of candidates) {
    if (candidate !== undefined && candidate !== null) {
      const trimmed = String(candidate).trim();
      if (trimmed !== "") {
        return trimmed;
      }
    }
  }
  return "";
}

function resetVisContainer(element, emptyText) {
  const fontFamily =
    '"Open Sans", "Noto Sans JP", "Noto Sans", "Noto Sans CJK KR", Helvetica, Arial, sans-serif';
  if (element.id === "vis") {
    element.style.width = "100%";
    element.style.height = "100%";
    element.style.fontFamily = fontFamily;
    element.innerHTML = "";
    if (emptyText) {
      element.textContent = emptyText;
    }
  } else if (emptyText) {
    element.innerHTML = `<div id='vis' style='font-family: "Open Sans", sans-serif;'></div>`;
    const child = element.querySelector("#vis");
    if (child) {
      child.textContent = emptyText;
    }
  } else {
    element.innerHTML = `<div id='vis' style='width: 100%; height: 100%; font-family: ${fontFamily};'></div>`;
  }
}

const baseOptions = {
  label_factor: {
    type: "number",
    label: "Axis Label Padding",
    default: 85,
    section: "Plot - Advanced",
    display: "range",
    order: 4,
  },
  label_fine: {
    type: "number",
    label: "Axis Label Positioning",
    default: 6,
    section: "Plot - Advanced",
    display: "range",
    order: 5,
  },
  levels: {
    type: "number",
    label: "Plot Levels",
    default: 3,
    section: "Plot",
  },
  domain_max: {
    type: "number",
    label: "Axis Max Override",
    section: "Plot",
  },
  rounded_strokes: {
    type: "boolean",
    label: "Rounded Strokes?",
    default: true,
    section: "Plot",
  },
  independent: {
    type: "boolean",
    label: "Normalize Axes?",
    default: false,
    section: "Plot",
  },
  labelScale: {
    type: "boolean",
    label: "Label Scale?",
    default: true,
    section: "Plot",
  },
  negatives: {
    type: "boolean",
    label: "Allow Negatives?",
    default: false,
    section: "Plot",
  },
  wrap_width: {
    type: "number",
    label: "Axis Label Wrapping",
    default: 100,
    section: "Plot - Advanced",
    order: 6,
  },
  opacity_area: {
    type: "number",
    label: "Area Darkness",
    display: "range",
    default: 15,
    section: "Series",
    order: 0,
  },
  dot_radius: {
    type: "number",
    label: "Point Radius",
    default: 30,
    display: "range",
    section: "Series",
    order: 1,
  },
  opacity_circles: {
    type: "number",
    label: "Background Darkness",
    display: "range",
    default: 15,
    section: "Plot - Advanced",
    order: 2,
  },
  backgroundColor: {
    type: `string`,
    label: `Background Color`,
    display: `color`,
    section: "Plot - Advanced",
    default: "#CDCDCD",
    order: 1,
  },
  axisColor: {
    type: `string`,
    label: `Axis Color`,
    display: `color`,
    section: "Plot - Advanced",
    default: "#CDCDCD",
    order: 0,
  },
  stroke_width: {
    type: "number",
    label: "Stroke Width",
    default: 15,
    display: "range",
    section: "Series",
    order: 2,
  },
  glow: {
    type: "number",
    label: "Glow Range",
    default: 2,
    display: "range",
    section: "Plot - Advanced",
  },
  axis_label_font: {
    type: "number",
    label: "Axis Label Font Size (px)",
    default: 12,
    section: "Plot - Advanced",
  },
  axis_scale_font: {
    type: "number",
    label: "Scale Font Size (px)",
    default: 12,
    section: "Plot - Advanced",
  },
  legend_font: {
    type: "number",
    label: "Legend Font Size (px)",
    default: 12,
    section: "Plot - Advanced",
  },
  legend_padding: {
    type: "number",
    label: "Legend Item Padding",
    default: 20,
    display: "range",
    section: "Plot - Advanced",
  },
  legend_side: {
    type: "string",
    label: "Legend",
    display: "select",
    values: [
      { none: "none" },
      { left: "left" },
      { right: "right" },
      { center: "center" },
    ],
    default: "left",
    section: "Plot",
  },
};

const visObject = {
  /**
   * Configuration options for your visualization. In Looker, these show up in the vis editor
   * panel but here, you can just manually set your default values in the code.
   **/
  /**
   * The create function gets called when the visualization is mounted but before any
   * data is passed to it.
   **/
  create: function (element, config) {
    resetVisContainer(element);
  },

  /**
   * UpdateAsync is the function that gets called (potentially) multiple times. It receives
   * the data and should update the visualization with the new data.
   **/
  updateAsync: function (
    data,
    element,
    config,
    queryResponse,
    details,
    doneRendering
  ) {
    this.clearErrors();

    if (!data || data.length < 1) {
      this.addError({
        title: "No results.",
        message: "",
      });

      resetVisContainer(element, "No Results");
      doneRendering();
      return;
    }

    resetVisContainer(element);

    // set the dimensions and margins of the graph
    const addLight = function (color, amount) {
      let cc = parseInt(color, 16) + amount;
      let c = cc > 255 ? 255 : cc;
      c = c.toString(16).length > 1 ? c.toString(16) : `0${c.toString(16)}`;
      return c;
    };
    const lighten = (color, amount) => {
      color =
        color.indexOf("#") >= 0 ? color.substring(1, color.length) : color;
      amount = parseInt((255 * amount) / 100);
      return (color = `#${addLight(color.substring(0, 2), amount)}${addLight(
        color.substring(2, 4),
        amount
      )}${addLight(color.substring(4, 6), amount)}`);
    };

    let margin = { top: 20, right: 20, bottom: 20, left: 20 },
      width = element.clientWidth || 600,
      height = element.clientHeight || 600;

    let series_default = [
      "#4A80BC",
      "#615894",
      "#F0C733",
      "#D13452",
      "#E48522",
      "#B977A9",
      "#7bc739",
      "#92b3d7",
      "#e38597",
    ];

    let originalData = data;
    let formattedData = [];
    let axes = [],
      moreData = [];
    let series = [];

    const allowNegatives = parseBooleanOption(
      config.negatives,
      baseOptions.negatives.default
    );
    const roundStrokes = parseBooleanOption(
      config.rounded_strokes,
      baseOptions.rounded_strokes.default
    );
    const independentAxes = parseBooleanOption(
      config.independent,
      baseOptions.independent.default
    );
    const showLabelScale = parseBooleanOption(
      config.labelScale,
      baseOptions.labelScale.default
    );

    try {
      if (queryResponse["pivots"]) {
        // grab the series labels
        if (
          !(queryResponse["fields"]["measure_like"].length % 2) &&
          allowNegatives
        ) {
          this.addError({
            title: "Can't display negatives with symmetric axes.",
            message: "Negatives can only be plotted on odd number of axes.",
          });
          doneRendering();
          return;
        }
        if (queryResponse["fields"]["measure_like"].length < 3) {
          this.addError({
            title: "Multiple measures only.",
            message: "This chart requires at least 3 measures.",
          });
          doneRendering();
          return;
        }
        if (queryResponse["fields"]["dimensions"].length > 0) {
          this.addError({
            title: "Single dimension only.",
            message:
              "This chart accepts only 1, pivoted or unpivoted dimension.",
          });
          doneRendering();
          return;
        }
        queryResponse["pivots"].forEach(function (d) {
          series.push(d["key"]);
        });
        // format the data
        // get measure-like field names and label
        queryResponse["fields"]["measure_like"].forEach(function (d) {
          axes.push({
            name: d["name"],
            label: resolveMeasureLabel(d),
          });
        });

        moreData = [];
        series.forEach(function (s, index) {
          let values = [];
          axes.forEach(function (a) {
            values.push({
              axis: a["label"],
              name: a["name"],
              value: data[0][a["name"]][s]["value"],
              rendered: data[0][a["name"]][s]["rendered"]
                ? data[0][a["name"]][s]["rendered"]
                : data[0][a["name"]][s]["value"],
              links: data[0][a["name"]][s]["links"],
            });
          });
          let set = [];
          values.forEach(function (v) {
            set.push(v);
          });
          moreData.push({
            label: String(s),
            data: set,
            color:
              index < 9
                ? series_default[index]
                : lighten("#D13452", index * 1.7),
          });
          formattedData.push(set);
        });
      } else {
        if (
          !(queryResponse["fields"]["measure_like"].length % 2) &&
          allowNegatives
        ) {
          this.addError({
            title: "Can't display negatives with symmetric axes.",
            message: "Negatives can only be plotted on odd number of axes.",
          });
          doneRendering();
          return;
        }
        if (queryResponse["fields"]["measure_like"].length < 3) {
          this.addError({
            title: "Multiple measures only.",
            message: "This chart requires at least 3 measures.",
          });
          doneRendering();
          return;
        }
        if (queryResponse["fields"]["dimension_like"].length > 1) {
          this.addError({
            title: "Single dimension only.",
            message:
              "This chart accepts only 1, pivoted or unpivoted dimension.",
          });
          doneRendering();
          return;
        }

        let dimensions = queryResponse["fields"]["dimensions"];

        if (!dimensions || dimensions.length === 0) {
          this.addError({
            title: "Dimension required.",
            message: "This chart requires exactly 1 dimension.",
          });
          doneRendering();
          return;
        }

        let qrn = dimensions[0].name;

        axes = [];
        queryResponse["fields"]["measure_like"].forEach(function (d) {
          axes.push({
            name: d["name"],
            label: resolveMeasureLabel(d),
          });
        });
        moreData = [];
        data.forEach(function (d, index) {
          let values = [];
          axes.forEach(function (a) {
            values.push({
              axis: a["label"],
              name: a["name"],
              value: d[a["name"]]["value"],
              rendered: d[a["name"]]["rendered"]
                ? d[a["name"]]["rendered"]
                : d[a["name"]]["value"],
              links: d[a["name"]]["links"],
            });
          });
          let set = [];
          values.forEach(function (v) {
            set.push(v);
          });
          moreData.push({
            label: String(d[qrn]["value"]),
            data: set,
            color:
              index < 9
                ? series_default[index]
                : lighten("#D13452", index * 1.7),
          });
          formattedData.push(set);
        });
        series = moreData.map((s) => s.label);
      }
      //color: index < 9 ? series_default[index] : lighten("#D13452", index*1.7),
      let opt = Object.assign({}, baseOptions);

      moreData.forEach(function (s, index) {
        opt[`${s.label}_color`] = {
          type: `string`,
          label: `${s.label} - Color`,
          display: `color`,
          section: "Series",
          default: `${s.color}`,
          //default: baseConfig[`${s.label}_color`] ? baseConfig[`${s.label}_color`] : [series_default[index]],
        };
      });
      this.trigger("registerOptions", opt);

      let color = scaleOrdinal().range(
        moreData.map(function (s) {
          return config[`${s.label}_color`] || s.color;
        })
      );

      let radarChartOptions1 = {};

      if (config.levels) {
        radarChartOptions1 = {
          w: width,
          h: height,
          margin: margin,
          maxValue: 0.5,
          levels: config.levels,
          roundStrokes: roundStrokes,
          color: color,
          axisFont: config.axis_label_font,
          scaleFont: config.axis_scale_font,
          labelFactor: (config.label_factor * 1.5) / 100,
          labelFine: config.label_fine * 1.2,
          wrapWidth: config.wrap_width,
          opacityArea: config.opacity_area / 100,
          dotRadius: config.dot_radius / 5,
          opacityCircles: config.opacity_circles / 200,
          backgroundColor: config.backgroundColor,
          axisColor: config.axisColor || config.axis_color,
          strokeWidth: config.stroke_width / 5,
          legendSide: config.legend_side,
          glow: config.glow / 20,
          negatives: allowNegatives,
          negativeR: config.negative_r || 0.81,
          independent: independentAxes,
          legendPad: config.legend_padding,
          legendFont: config.legend_font,
          domainMax: config.domain_max,
          labelScale: showLabelScale,
        };
        RadarChart(
          "#vis",
          formattedData,
          radarChartOptions1,
          moreData,
          [],
          originalData,
          axes,
          doneRendering
        );
      } else {
        doneRendering();
      }
    } catch (error) {
      console.error("Spider Viz Rendering Error:", error);

      this.addError({
        title: "Visualization Error",
        message:
          "An unexpected error occurred while rendering the spider chart. Please check your data layout or options.",
      });

      doneRendering();
    }
  },
};

looker.plugins.visualizations.add(visObject);
