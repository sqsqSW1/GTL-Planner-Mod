var GTL = (() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __commonJS = (cb, mod) => function __require() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key2 of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key2) && key2 !== except)
          __defProp(to, key2, { get: () => from[key2], enumerable: !(desc = __getOwnPropDesc(from, key2)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // node_modules/@dagrejs/graphlib/lib/graph.js
  var require_graph = __commonJS({
    "node_modules/@dagrejs/graphlib/lib/graph.js"(exports, module) {
      "use strict";
      var DEFAULT_EDGE_NAME = "\0";
      var GRAPH_NODE = "\0";
      var EDGE_KEY_DELIM = "";
      var Graph = class {
        _isDirected = true;
        _isMultigraph = false;
        _isCompound = false;
        // Label for the graph itself
        _label;
        // Defaults to be set when creating a new node
        _defaultNodeLabelFn = () => void 0;
        // Defaults to be set when creating a new edge
        _defaultEdgeLabelFn = () => void 0;
        // v -> label
        _nodes = {};
        // v -> edgeObj
        _in = {};
        // u -> v -> Number
        _preds = {};
        // v -> edgeObj
        _out = {};
        // v -> w -> Number
        _sucs = {};
        // e -> edgeObj
        _edgeObjs = {};
        // e -> label
        _edgeLabels = {};
        /* Number of nodes in the graph. Should only be changed by the implementation. */
        _nodeCount = 0;
        /* Number of edges in the graph. Should only be changed by the implementation. */
        _edgeCount = 0;
        _parent;
        _children;
        constructor(opts) {
          if (opts) {
            this._isDirected = Object.hasOwn(opts, "directed") ? opts.directed : true;
            this._isMultigraph = Object.hasOwn(opts, "multigraph") ? opts.multigraph : false;
            this._isCompound = Object.hasOwn(opts, "compound") ? opts.compound : false;
          }
          if (this._isCompound) {
            this._parent = {};
            this._children = {};
            this._children[GRAPH_NODE] = {};
          }
        }
        /* === Graph functions ========= */
        /**
         * Whether graph was created with 'directed' flag set to true or not.
         */
        isDirected() {
          return this._isDirected;
        }
        /**
         * Whether graph was created with 'multigraph' flag set to true or not.
         */
        isMultigraph() {
          return this._isMultigraph;
        }
        /**
         * Whether graph was created with 'compound' flag set to true or not.
         */
        isCompound() {
          return this._isCompound;
        }
        /**
         * Sets the label of the graph.
         */
        setGraph(label) {
          this._label = label;
          return this;
        }
        /**
         * Gets the graph label.
         */
        graph() {
          return this._label;
        }
        /* === Node functions ========== */
        /**
         * Sets the default node label. If newDefault is a function, it will be
         * invoked ach time when setting a label for a node. Otherwise, this label
         * will be assigned as default label in case if no label was specified while
         * setting a node.
         * Complexity: O(1).
         */
        setDefaultNodeLabel(newDefault) {
          this._defaultNodeLabelFn = newDefault;
          if (typeof newDefault !== "function") {
            this._defaultNodeLabelFn = () => newDefault;
          }
          return this;
        }
        /**
         * Gets the number of nodes in the graph.
         * Complexity: O(1).
         */
        nodeCount() {
          return this._nodeCount;
        }
        /**
         * Gets all nodes of the graph. Note, the in case of compound graph subnodes are
         * not included in list.
         * Complexity: O(1).
         */
        nodes() {
          return Object.keys(this._nodes);
        }
        /**
         * Gets list of nodes without in-edges.
         * Complexity: O(|V|).
         */
        sources() {
          var self = this;
          return this.nodes().filter((v) => Object.keys(self._in[v]).length === 0);
        }
        /**
         * Gets list of nodes without out-edges.
         * Complexity: O(|V|).
         */
        sinks() {
          var self = this;
          return this.nodes().filter((v) => Object.keys(self._out[v]).length === 0);
        }
        /**
         * Invokes setNode method for each node in names list.
         * Complexity: O(|names|).
         */
        setNodes(vs, value) {
          var args = arguments;
          var self = this;
          vs.forEach(function(v) {
            if (args.length > 1) {
              self.setNode(v, value);
            } else {
              self.setNode(v);
            }
          });
          return this;
        }
        /**
         * Creates or updates the value for the node v in the graph. If label is supplied
         * it is set as the value for the node. If label is not supplied and the node was
         * created by this call then the default node label will be assigned.
         * Complexity: O(1).
         */
        setNode(v, value) {
          if (Object.hasOwn(this._nodes, v)) {
            if (arguments.length > 1) {
              this._nodes[v] = value;
            }
            return this;
          }
          this._nodes[v] = arguments.length > 1 ? value : this._defaultNodeLabelFn(v);
          if (this._isCompound) {
            this._parent[v] = GRAPH_NODE;
            this._children[v] = {};
            this._children[GRAPH_NODE][v] = true;
          }
          this._in[v] = {};
          this._preds[v] = {};
          this._out[v] = {};
          this._sucs[v] = {};
          ++this._nodeCount;
          return this;
        }
        /**
         * Gets the label of node with specified name.
         * Complexity: O(|V|).
         */
        node(v) {
          return this._nodes[v];
        }
        /**
         * Detects whether graph has a node with specified name or not.
         */
        hasNode(v) {
          return Object.hasOwn(this._nodes, v);
        }
        /**
         * Remove the node with the name from the graph or do nothing if the node is not in
         * the graph. If the node was removed this function also removes any incident
         * edges.
         * Complexity: O(1).
         */
        removeNode(v) {
          var self = this;
          if (Object.hasOwn(this._nodes, v)) {
            var removeEdge = (e) => self.removeEdge(self._edgeObjs[e]);
            delete this._nodes[v];
            if (this._isCompound) {
              this._removeFromParentsChildList(v);
              delete this._parent[v];
              this.children(v).forEach(function(child) {
                self.setParent(child);
              });
              delete this._children[v];
            }
            Object.keys(this._in[v]).forEach(removeEdge);
            delete this._in[v];
            delete this._preds[v];
            Object.keys(this._out[v]).forEach(removeEdge);
            delete this._out[v];
            delete this._sucs[v];
            --this._nodeCount;
          }
          return this;
        }
        /**
         * Sets node p as a parent for node v if it is defined, or removes the
         * parent for v if p is undefined. Method throws an exception in case of
         * invoking it in context of noncompound graph.
         * Average-case complexity: O(1).
         */
        setParent(v, parent) {
          if (!this._isCompound) {
            throw new Error("Cannot set parent in a non-compound graph");
          }
          if (parent === void 0) {
            parent = GRAPH_NODE;
          } else {
            parent += "";
            for (var ancestor = parent; ancestor !== void 0; ancestor = this.parent(ancestor)) {
              if (ancestor === v) {
                throw new Error("Setting " + parent + " as parent of " + v + " would create a cycle");
              }
            }
            this.setNode(parent);
          }
          this.setNode(v);
          this._removeFromParentsChildList(v);
          this._parent[v] = parent;
          this._children[parent][v] = true;
          return this;
        }
        _removeFromParentsChildList(v) {
          delete this._children[this._parent[v]][v];
        }
        /**
         * Gets parent node for node v.
         * Complexity: O(1).
         */
        parent(v) {
          if (this._isCompound) {
            var parent = this._parent[v];
            if (parent !== GRAPH_NODE) {
              return parent;
            }
          }
        }
        /**
         * Gets list of direct children of node v.
         * Complexity: O(1).
         */
        children(v = GRAPH_NODE) {
          if (this._isCompound) {
            var children = this._children[v];
            if (children) {
              return Object.keys(children);
            }
          } else if (v === GRAPH_NODE) {
            return this.nodes();
          } else if (this.hasNode(v)) {
            return [];
          }
        }
        /**
         * Return all nodes that are predecessors of the specified node or undefined if node v is not in
         * the graph. Behavior is undefined for undirected graphs - use neighbors instead.
         * Complexity: O(|V|).
         */
        predecessors(v) {
          var predsV = this._preds[v];
          if (predsV) {
            return Object.keys(predsV);
          }
        }
        /**
         * Return all nodes that are successors of the specified node or undefined if node v is not in
         * the graph. Behavior is undefined for undirected graphs - use neighbors instead.
         * Complexity: O(|V|).
         */
        successors(v) {
          var sucsV = this._sucs[v];
          if (sucsV) {
            return Object.keys(sucsV);
          }
        }
        /**
         * Return all nodes that are predecessors or successors of the specified node or undefined if
         * node v is not in the graph.
         * Complexity: O(|V|).
         */
        neighbors(v) {
          var preds = this.predecessors(v);
          if (preds) {
            const union = new Set(preds);
            for (var succ of this.successors(v)) {
              union.add(succ);
            }
            return Array.from(union.values());
          }
        }
        isLeaf(v) {
          var neighbors;
          if (this.isDirected()) {
            neighbors = this.successors(v);
          } else {
            neighbors = this.neighbors(v);
          }
          return neighbors.length === 0;
        }
        /**
         * Creates new graph with nodes filtered via filter. Edges incident to rejected node
         * are also removed. In case of compound graph, if parent is rejected by filter,
         * than all its children are rejected too.
         * Average-case complexity: O(|E|+|V|).
         */
        filterNodes(filter) {
          var copy = new this.constructor({
            directed: this._isDirected,
            multigraph: this._isMultigraph,
            compound: this._isCompound
          });
          copy.setGraph(this.graph());
          var self = this;
          Object.entries(this._nodes).forEach(function([v, value]) {
            if (filter(v)) {
              copy.setNode(v, value);
            }
          });
          Object.values(this._edgeObjs).forEach(function(e) {
            if (copy.hasNode(e.v) && copy.hasNode(e.w)) {
              copy.setEdge(e, self.edge(e));
            }
          });
          var parents = {};
          function findParent(v) {
            var parent = self.parent(v);
            if (parent === void 0 || copy.hasNode(parent)) {
              parents[v] = parent;
              return parent;
            } else if (parent in parents) {
              return parents[parent];
            } else {
              return findParent(parent);
            }
          }
          if (this._isCompound) {
            copy.nodes().forEach((v) => copy.setParent(v, findParent(v)));
          }
          return copy;
        }
        /* === Edge functions ========== */
        /**
         * Sets the default edge label or factory function. This label will be
         * assigned as default label in case if no label was specified while setting
         * an edge or this function will be invoked each time when setting an edge
         * with no label specified and returned value * will be used as a label for edge.
         * Complexity: O(1).
         */
        setDefaultEdgeLabel(newDefault) {
          this._defaultEdgeLabelFn = newDefault;
          if (typeof newDefault !== "function") {
            this._defaultEdgeLabelFn = () => newDefault;
          }
          return this;
        }
        /**
         * Gets the number of edges in the graph.
         * Complexity: O(1).
         */
        edgeCount() {
          return this._edgeCount;
        }
        /**
         * Gets edges of the graph. In case of compound graph subgraphs are not considered.
         * Complexity: O(|E|).
         */
        edges() {
          return Object.values(this._edgeObjs);
        }
        /**
         * Establish an edges path over the nodes in nodes list. If some edge is already
         * exists, it will update its label, otherwise it will create an edge between pair
         * of nodes with label provided or default label if no label provided.
         * Complexity: O(|nodes|).
         */
        setPath(vs, value) {
          var self = this;
          var args = arguments;
          vs.reduce(function(v, w) {
            if (args.length > 1) {
              self.setEdge(v, w, value);
            } else {
              self.setEdge(v, w);
            }
            return w;
          });
          return this;
        }
        /**
         * Creates or updates the label for the edge (v, w) with the optionally supplied
         * name. If label is supplied it is set as the value for the edge. If label is not
         * supplied and the edge was created by this call then the default edge label will
         * be assigned. The name parameter is only useful with multigraphs.
         */
        setEdge() {
          var v, w, name, value;
          var valueSpecified = false;
          var arg0 = arguments[0];
          if (typeof arg0 === "object" && arg0 !== null && "v" in arg0) {
            v = arg0.v;
            w = arg0.w;
            name = arg0.name;
            if (arguments.length === 2) {
              value = arguments[1];
              valueSpecified = true;
            }
          } else {
            v = arg0;
            w = arguments[1];
            name = arguments[3];
            if (arguments.length > 2) {
              value = arguments[2];
              valueSpecified = true;
            }
          }
          v = "" + v;
          w = "" + w;
          if (name !== void 0) {
            name = "" + name;
          }
          var e = edgeArgsToId(this._isDirected, v, w, name);
          if (Object.hasOwn(this._edgeLabels, e)) {
            if (valueSpecified) {
              this._edgeLabels[e] = value;
            }
            return this;
          }
          if (name !== void 0 && !this._isMultigraph) {
            throw new Error("Cannot set a named edge when isMultigraph = false");
          }
          this.setNode(v);
          this.setNode(w);
          this._edgeLabels[e] = valueSpecified ? value : this._defaultEdgeLabelFn(v, w, name);
          var edgeObj = edgeArgsToObj(this._isDirected, v, w, name);
          v = edgeObj.v;
          w = edgeObj.w;
          Object.freeze(edgeObj);
          this._edgeObjs[e] = edgeObj;
          incrementOrInitEntry(this._preds[w], v);
          incrementOrInitEntry(this._sucs[v], w);
          this._in[w][e] = edgeObj;
          this._out[v][e] = edgeObj;
          this._edgeCount++;
          return this;
        }
        /**
         * Gets the label for the specified edge.
         * Complexity: O(1).
         */
        edge(v, w, name) {
          var e = arguments.length === 1 ? edgeObjToId(this._isDirected, arguments[0]) : edgeArgsToId(this._isDirected, v, w, name);
          return this._edgeLabels[e];
        }
        /**
         * Gets the label for the specified edge and converts it to an object.
         * Complexity: O(1)
         */
        edgeAsObj() {
          const edge = this.edge(...arguments);
          if (typeof edge !== "object") {
            return { label: edge };
          }
          return edge;
        }
        /**
         * Detects whether the graph contains specified edge or not. No subgraphs are considered.
         * Complexity: O(1).
         */
        hasEdge(v, w, name) {
          var e = arguments.length === 1 ? edgeObjToId(this._isDirected, arguments[0]) : edgeArgsToId(this._isDirected, v, w, name);
          return Object.hasOwn(this._edgeLabels, e);
        }
        /**
         * Removes the specified edge from the graph. No subgraphs are considered.
         * Complexity: O(1).
         */
        removeEdge(v, w, name) {
          var e = arguments.length === 1 ? edgeObjToId(this._isDirected, arguments[0]) : edgeArgsToId(this._isDirected, v, w, name);
          var edge = this._edgeObjs[e];
          if (edge) {
            v = edge.v;
            w = edge.w;
            delete this._edgeLabels[e];
            delete this._edgeObjs[e];
            decrementOrRemoveEntry(this._preds[w], v);
            decrementOrRemoveEntry(this._sucs[v], w);
            delete this._in[w][e];
            delete this._out[v][e];
            this._edgeCount--;
          }
          return this;
        }
        /**
         * Return all edges that point to the node v. Optionally filters those edges down to just those
         * coming from node u. Behavior is undefined for undirected graphs - use nodeEdges instead.
         * Complexity: O(|E|).
         */
        inEdges(v, u) {
          var inV = this._in[v];
          if (inV) {
            var edges = Object.values(inV);
            if (!u) {
              return edges;
            }
            return edges.filter((edge) => edge.v === u);
          }
        }
        /**
         * Return all edges that are pointed at by node v. Optionally filters those edges down to just
         * those point to w. Behavior is undefined for undirected graphs - use nodeEdges instead.
         * Complexity: O(|E|).
         */
        outEdges(v, w) {
          var outV = this._out[v];
          if (outV) {
            var edges = Object.values(outV);
            if (!w) {
              return edges;
            }
            return edges.filter((edge) => edge.w === w);
          }
        }
        /**
         * Returns all edges to or from node v regardless of direction. Optionally filters those edges
         * down to just those between nodes v and w regardless of direction.
         * Complexity: O(|E|).
         */
        nodeEdges(v, w) {
          var inEdges = this.inEdges(v, w);
          if (inEdges) {
            return inEdges.concat(this.outEdges(v, w));
          }
        }
      };
      function incrementOrInitEntry(map, k) {
        if (map[k]) {
          map[k]++;
        } else {
          map[k] = 1;
        }
      }
      function decrementOrRemoveEntry(map, k) {
        if (!--map[k]) {
          delete map[k];
        }
      }
      function edgeArgsToId(isDirected, v_, w_, name) {
        var v = "" + v_;
        var w = "" + w_;
        if (!isDirected && v > w) {
          var tmp = v;
          v = w;
          w = tmp;
        }
        return v + EDGE_KEY_DELIM + w + EDGE_KEY_DELIM + (name === void 0 ? DEFAULT_EDGE_NAME : name);
      }
      function edgeArgsToObj(isDirected, v_, w_, name) {
        var v = "" + v_;
        var w = "" + w_;
        if (!isDirected && v > w) {
          var tmp = v;
          v = w;
          w = tmp;
        }
        var edgeObj = { v, w };
        if (name) {
          edgeObj.name = name;
        }
        return edgeObj;
      }
      function edgeObjToId(isDirected, edgeObj) {
        return edgeArgsToId(isDirected, edgeObj.v, edgeObj.w, edgeObj.name);
      }
      module.exports = Graph;
    }
  });

  // node_modules/@dagrejs/graphlib/lib/version.js
  var require_version = __commonJS({
    "node_modules/@dagrejs/graphlib/lib/version.js"(exports, module) {
      module.exports = "2.2.4";
    }
  });

  // node_modules/@dagrejs/graphlib/lib/index.js
  var require_lib = __commonJS({
    "node_modules/@dagrejs/graphlib/lib/index.js"(exports, module) {
      module.exports = {
        Graph: require_graph(),
        version: require_version()
      };
    }
  });

  // node_modules/@dagrejs/graphlib/lib/json.js
  var require_json = __commonJS({
    "node_modules/@dagrejs/graphlib/lib/json.js"(exports, module) {
      var Graph = require_graph();
      module.exports = {
        write,
        read
      };
      function write(g) {
        var json = {
          options: {
            directed: g.isDirected(),
            multigraph: g.isMultigraph(),
            compound: g.isCompound()
          },
          nodes: writeNodes(g),
          edges: writeEdges(g)
        };
        if (g.graph() !== void 0) {
          json.value = structuredClone(g.graph());
        }
        return json;
      }
      function writeNodes(g) {
        return g.nodes().map(function(v) {
          var nodeValue = g.node(v);
          var parent = g.parent(v);
          var node = { v };
          if (nodeValue !== void 0) {
            node.value = nodeValue;
          }
          if (parent !== void 0) {
            node.parent = parent;
          }
          return node;
        });
      }
      function writeEdges(g) {
        return g.edges().map(function(e) {
          var edgeValue = g.edge(e);
          var edge = { v: e.v, w: e.w };
          if (e.name !== void 0) {
            edge.name = e.name;
          }
          if (edgeValue !== void 0) {
            edge.value = edgeValue;
          }
          return edge;
        });
      }
      function read(json) {
        var g = new Graph(json.options).setGraph(json.value);
        json.nodes.forEach(function(entry) {
          g.setNode(entry.v, entry.value);
          if (entry.parent) {
            g.setParent(entry.v, entry.parent);
          }
        });
        json.edges.forEach(function(entry) {
          g.setEdge({ v: entry.v, w: entry.w, name: entry.name }, entry.value);
        });
        return g;
      }
    }
  });

  // node_modules/@dagrejs/graphlib/lib/alg/components.js
  var require_components = __commonJS({
    "node_modules/@dagrejs/graphlib/lib/alg/components.js"(exports, module) {
      module.exports = components;
      function components(g) {
        var visited = {};
        var cmpts = [];
        var cmpt;
        function dfs(v) {
          if (Object.hasOwn(visited, v)) return;
          visited[v] = true;
          cmpt.push(v);
          g.successors(v).forEach(dfs);
          g.predecessors(v).forEach(dfs);
        }
        g.nodes().forEach(function(v) {
          cmpt = [];
          dfs(v);
          if (cmpt.length) {
            cmpts.push(cmpt);
          }
        });
        return cmpts;
      }
    }
  });

  // node_modules/@dagrejs/graphlib/lib/data/priority-queue.js
  var require_priority_queue = __commonJS({
    "node_modules/@dagrejs/graphlib/lib/data/priority-queue.js"(exports, module) {
      var PriorityQueue = class {
        _arr = [];
        _keyIndices = {};
        /**
         * Returns the number of elements in the queue. Takes `O(1)` time.
         */
        size() {
          return this._arr.length;
        }
        /**
         * Returns the keys that are in the queue. Takes `O(n)` time.
         */
        keys() {
          return this._arr.map(function(x) {
            return x.key;
          });
        }
        /**
         * Returns `true` if **key** is in the queue and `false` if not.
         */
        has(key2) {
          return Object.hasOwn(this._keyIndices, key2);
        }
        /**
         * Returns the priority for **key**. If **key** is not present in the queue
         * then this function returns `undefined`. Takes `O(1)` time.
         *
         * @param {Object} key
         */
        priority(key2) {
          var index = this._keyIndices[key2];
          if (index !== void 0) {
            return this._arr[index].priority;
          }
        }
        /**
         * Returns the key for the minimum element in this queue. If the queue is
         * empty this function throws an Error. Takes `O(1)` time.
         */
        min() {
          if (this.size() === 0) {
            throw new Error("Queue underflow");
          }
          return this._arr[0].key;
        }
        /**
         * Inserts a new key into the priority queue. If the key already exists in
         * the queue this function returns `false`; otherwise it will return `true`.
         * Takes `O(n)` time.
         *
         * @param {Object} key the key to add
         * @param {Number} priority the initial priority for the key
         */
        add(key2, priority) {
          var keyIndices = this._keyIndices;
          key2 = String(key2);
          if (!Object.hasOwn(keyIndices, key2)) {
            var arr = this._arr;
            var index = arr.length;
            keyIndices[key2] = index;
            arr.push({ key: key2, priority });
            this._decrease(index);
            return true;
          }
          return false;
        }
        /**
         * Removes and returns the smallest key in the queue. Takes `O(log n)` time.
         */
        removeMin() {
          this._swap(0, this._arr.length - 1);
          var min = this._arr.pop();
          delete this._keyIndices[min.key];
          this._heapify(0);
          return min.key;
        }
        /**
         * Decreases the priority for **key** to **priority**. If the new priority is
         * greater than the previous priority, this function will throw an Error.
         *
         * @param {Object} key the key for which to raise priority
         * @param {Number} priority the new priority for the key
         */
        decrease(key2, priority) {
          var index = this._keyIndices[key2];
          if (priority > this._arr[index].priority) {
            throw new Error("New priority is greater than current priority. Key: " + key2 + " Old: " + this._arr[index].priority + " New: " + priority);
          }
          this._arr[index].priority = priority;
          this._decrease(index);
        }
        _heapify(i) {
          var arr = this._arr;
          var l = 2 * i;
          var r = l + 1;
          var largest = i;
          if (l < arr.length) {
            largest = arr[l].priority < arr[largest].priority ? l : largest;
            if (r < arr.length) {
              largest = arr[r].priority < arr[largest].priority ? r : largest;
            }
            if (largest !== i) {
              this._swap(i, largest);
              this._heapify(largest);
            }
          }
        }
        _decrease(index) {
          var arr = this._arr;
          var priority = arr[index].priority;
          var parent;
          while (index !== 0) {
            parent = index >> 1;
            if (arr[parent].priority < priority) {
              break;
            }
            this._swap(index, parent);
            index = parent;
          }
        }
        _swap(i, j) {
          var arr = this._arr;
          var keyIndices = this._keyIndices;
          var origArrI = arr[i];
          var origArrJ = arr[j];
          arr[i] = origArrJ;
          arr[j] = origArrI;
          keyIndices[origArrJ.key] = i;
          keyIndices[origArrI.key] = j;
        }
      };
      module.exports = PriorityQueue;
    }
  });

  // node_modules/@dagrejs/graphlib/lib/alg/dijkstra.js
  var require_dijkstra = __commonJS({
    "node_modules/@dagrejs/graphlib/lib/alg/dijkstra.js"(exports, module) {
      var PriorityQueue = require_priority_queue();
      module.exports = dijkstra;
      var DEFAULT_WEIGHT_FUNC = () => 1;
      function dijkstra(g, source, weightFn, edgeFn) {
        return runDijkstra(
          g,
          String(source),
          weightFn || DEFAULT_WEIGHT_FUNC,
          edgeFn || function(v) {
            return g.outEdges(v);
          }
        );
      }
      function runDijkstra(g, source, weightFn, edgeFn) {
        var results = {};
        var pq = new PriorityQueue();
        var v, vEntry;
        var updateNeighbors = function(edge) {
          var w = edge.v !== v ? edge.v : edge.w;
          var wEntry = results[w];
          var weight = weightFn(edge);
          var distance = vEntry.distance + weight;
          if (weight < 0) {
            throw new Error("dijkstra does not allow negative edge weights. Bad edge: " + edge + " Weight: " + weight);
          }
          if (distance < wEntry.distance) {
            wEntry.distance = distance;
            wEntry.predecessor = v;
            pq.decrease(w, distance);
          }
        };
        g.nodes().forEach(function(v2) {
          var distance = v2 === source ? 0 : Number.POSITIVE_INFINITY;
          results[v2] = { distance };
          pq.add(v2, distance);
        });
        while (pq.size() > 0) {
          v = pq.removeMin();
          vEntry = results[v];
          if (vEntry.distance === Number.POSITIVE_INFINITY) {
            break;
          }
          edgeFn(v).forEach(updateNeighbors);
        }
        return results;
      }
    }
  });

  // node_modules/@dagrejs/graphlib/lib/alg/dijkstra-all.js
  var require_dijkstra_all = __commonJS({
    "node_modules/@dagrejs/graphlib/lib/alg/dijkstra-all.js"(exports, module) {
      var dijkstra = require_dijkstra();
      module.exports = dijkstraAll;
      function dijkstraAll(g, weightFunc, edgeFunc) {
        return g.nodes().reduce(function(acc, v) {
          acc[v] = dijkstra(g, v, weightFunc, edgeFunc);
          return acc;
        }, {});
      }
    }
  });

  // node_modules/@dagrejs/graphlib/lib/alg/tarjan.js
  var require_tarjan = __commonJS({
    "node_modules/@dagrejs/graphlib/lib/alg/tarjan.js"(exports, module) {
      module.exports = tarjan;
      function tarjan(g) {
        var index = 0;
        var stack = [];
        var visited = {};
        var results = [];
        function dfs(v) {
          var entry = visited[v] = {
            onStack: true,
            lowlink: index,
            index: index++
          };
          stack.push(v);
          g.successors(v).forEach(function(w2) {
            if (!Object.hasOwn(visited, w2)) {
              dfs(w2);
              entry.lowlink = Math.min(entry.lowlink, visited[w2].lowlink);
            } else if (visited[w2].onStack) {
              entry.lowlink = Math.min(entry.lowlink, visited[w2].index);
            }
          });
          if (entry.lowlink === entry.index) {
            var cmpt = [];
            var w;
            do {
              w = stack.pop();
              visited[w].onStack = false;
              cmpt.push(w);
            } while (v !== w);
            results.push(cmpt);
          }
        }
        g.nodes().forEach(function(v) {
          if (!Object.hasOwn(visited, v)) {
            dfs(v);
          }
        });
        return results;
      }
    }
  });

  // node_modules/@dagrejs/graphlib/lib/alg/find-cycles.js
  var require_find_cycles = __commonJS({
    "node_modules/@dagrejs/graphlib/lib/alg/find-cycles.js"(exports, module) {
      var tarjan = require_tarjan();
      module.exports = findCycles;
      function findCycles(g) {
        return tarjan(g).filter(function(cmpt) {
          return cmpt.length > 1 || cmpt.length === 1 && g.hasEdge(cmpt[0], cmpt[0]);
        });
      }
    }
  });

  // node_modules/@dagrejs/graphlib/lib/alg/floyd-warshall.js
  var require_floyd_warshall = __commonJS({
    "node_modules/@dagrejs/graphlib/lib/alg/floyd-warshall.js"(exports, module) {
      module.exports = floydWarshall;
      var DEFAULT_WEIGHT_FUNC = () => 1;
      function floydWarshall(g, weightFn, edgeFn) {
        return runFloydWarshall(
          g,
          weightFn || DEFAULT_WEIGHT_FUNC,
          edgeFn || function(v) {
            return g.outEdges(v);
          }
        );
      }
      function runFloydWarshall(g, weightFn, edgeFn) {
        var results = {};
        var nodes = g.nodes();
        nodes.forEach(function(v) {
          results[v] = {};
          results[v][v] = { distance: 0 };
          nodes.forEach(function(w) {
            if (v !== w) {
              results[v][w] = { distance: Number.POSITIVE_INFINITY };
            }
          });
          edgeFn(v).forEach(function(edge) {
            var w = edge.v === v ? edge.w : edge.v;
            var d = weightFn(edge);
            results[v][w] = { distance: d, predecessor: v };
          });
        });
        nodes.forEach(function(k) {
          var rowK = results[k];
          nodes.forEach(function(i) {
            var rowI = results[i];
            nodes.forEach(function(j) {
              var ik = rowI[k];
              var kj = rowK[j];
              var ij = rowI[j];
              var altDistance = ik.distance + kj.distance;
              if (altDistance < ij.distance) {
                ij.distance = altDistance;
                ij.predecessor = kj.predecessor;
              }
            });
          });
        });
        return results;
      }
    }
  });

  // node_modules/@dagrejs/graphlib/lib/alg/topsort.js
  var require_topsort = __commonJS({
    "node_modules/@dagrejs/graphlib/lib/alg/topsort.js"(exports, module) {
      function topsort(g) {
        var visited = {};
        var stack = {};
        var results = [];
        function visit(node) {
          if (Object.hasOwn(stack, node)) {
            throw new CycleException();
          }
          if (!Object.hasOwn(visited, node)) {
            stack[node] = true;
            visited[node] = true;
            g.predecessors(node).forEach(visit);
            delete stack[node];
            results.push(node);
          }
        }
        g.sinks().forEach(visit);
        if (Object.keys(visited).length !== g.nodeCount()) {
          throw new CycleException();
        }
        return results;
      }
      var CycleException = class extends Error {
        constructor() {
          super(...arguments);
        }
      };
      module.exports = topsort;
      topsort.CycleException = CycleException;
    }
  });

  // node_modules/@dagrejs/graphlib/lib/alg/is-acyclic.js
  var require_is_acyclic = __commonJS({
    "node_modules/@dagrejs/graphlib/lib/alg/is-acyclic.js"(exports, module) {
      var topsort = require_topsort();
      module.exports = isAcyclic;
      function isAcyclic(g) {
        try {
          topsort(g);
        } catch (e) {
          if (e instanceof topsort.CycleException) {
            return false;
          }
          throw e;
        }
        return true;
      }
    }
  });

  // node_modules/@dagrejs/graphlib/lib/alg/dfs.js
  var require_dfs = __commonJS({
    "node_modules/@dagrejs/graphlib/lib/alg/dfs.js"(exports, module) {
      module.exports = dfs;
      function dfs(g, vs, order) {
        if (!Array.isArray(vs)) {
          vs = [vs];
        }
        var navigation = g.isDirected() ? (v) => g.successors(v) : (v) => g.neighbors(v);
        var orderFunc = order === "post" ? postOrderDfs : preOrderDfs;
        var acc = [];
        var visited = {};
        vs.forEach((v) => {
          if (!g.hasNode(v)) {
            throw new Error("Graph does not have node: " + v);
          }
          orderFunc(v, navigation, visited, acc);
        });
        return acc;
      }
      function postOrderDfs(v, navigation, visited, acc) {
        var stack = [[v, false]];
        while (stack.length > 0) {
          var curr = stack.pop();
          if (curr[1]) {
            acc.push(curr[0]);
          } else {
            if (!Object.hasOwn(visited, curr[0])) {
              visited[curr[0]] = true;
              stack.push([curr[0], true]);
              forEachRight(navigation(curr[0]), (w) => stack.push([w, false]));
            }
          }
        }
      }
      function preOrderDfs(v, navigation, visited, acc) {
        var stack = [v];
        while (stack.length > 0) {
          var curr = stack.pop();
          if (!Object.hasOwn(visited, curr)) {
            visited[curr] = true;
            acc.push(curr);
            forEachRight(navigation(curr), (w) => stack.push(w));
          }
        }
      }
      function forEachRight(array, iteratee) {
        var length = array.length;
        while (length--) {
          iteratee(array[length], length, array);
        }
        return array;
      }
    }
  });

  // node_modules/@dagrejs/graphlib/lib/alg/postorder.js
  var require_postorder = __commonJS({
    "node_modules/@dagrejs/graphlib/lib/alg/postorder.js"(exports, module) {
      var dfs = require_dfs();
      module.exports = postorder;
      function postorder(g, vs) {
        return dfs(g, vs, "post");
      }
    }
  });

  // node_modules/@dagrejs/graphlib/lib/alg/preorder.js
  var require_preorder = __commonJS({
    "node_modules/@dagrejs/graphlib/lib/alg/preorder.js"(exports, module) {
      var dfs = require_dfs();
      module.exports = preorder;
      function preorder(g, vs) {
        return dfs(g, vs, "pre");
      }
    }
  });

  // node_modules/@dagrejs/graphlib/lib/alg/prim.js
  var require_prim = __commonJS({
    "node_modules/@dagrejs/graphlib/lib/alg/prim.js"(exports, module) {
      var Graph = require_graph();
      var PriorityQueue = require_priority_queue();
      module.exports = prim;
      function prim(g, weightFunc) {
        var result = new Graph();
        var parents = {};
        var pq = new PriorityQueue();
        var v;
        function updateNeighbors(edge) {
          var w = edge.v === v ? edge.w : edge.v;
          var pri = pq.priority(w);
          if (pri !== void 0) {
            var edgeWeight = weightFunc(edge);
            if (edgeWeight < pri) {
              parents[w] = v;
              pq.decrease(w, edgeWeight);
            }
          }
        }
        if (g.nodeCount() === 0) {
          return result;
        }
        g.nodes().forEach(function(v2) {
          pq.add(v2, Number.POSITIVE_INFINITY);
          result.setNode(v2);
        });
        pq.decrease(g.nodes()[0], 0);
        var init2 = false;
        while (pq.size() > 0) {
          v = pq.removeMin();
          if (Object.hasOwn(parents, v)) {
            result.setEdge(v, parents[v]);
          } else if (init2) {
            throw new Error("Input graph is not connected: " + g);
          } else {
            init2 = true;
          }
          g.nodeEdges(v).forEach(updateNeighbors);
        }
        return result;
      }
    }
  });

  // node_modules/@dagrejs/graphlib/lib/alg/index.js
  var require_alg = __commonJS({
    "node_modules/@dagrejs/graphlib/lib/alg/index.js"(exports, module) {
      module.exports = {
        components: require_components(),
        dijkstra: require_dijkstra(),
        dijkstraAll: require_dijkstra_all(),
        findCycles: require_find_cycles(),
        floydWarshall: require_floyd_warshall(),
        isAcyclic: require_is_acyclic(),
        postorder: require_postorder(),
        preorder: require_preorder(),
        prim: require_prim(),
        tarjan: require_tarjan(),
        topsort: require_topsort()
      };
    }
  });

  // node_modules/@dagrejs/graphlib/index.js
  var require_graphlib = __commonJS({
    "node_modules/@dagrejs/graphlib/index.js"(exports, module) {
      var lib = require_lib();
      module.exports = {
        Graph: lib.Graph,
        json: require_json(),
        alg: require_alg(),
        version: lib.version
      };
    }
  });

  // node_modules/@dagrejs/dagre/lib/data/list.js
  var require_list = __commonJS({
    "node_modules/@dagrejs/dagre/lib/data/list.js"(exports, module) {
      var List = class {
        constructor() {
          let sentinel = {};
          sentinel._next = sentinel._prev = sentinel;
          this._sentinel = sentinel;
        }
        dequeue() {
          let sentinel = this._sentinel;
          let entry = sentinel._prev;
          if (entry !== sentinel) {
            unlink(entry);
            return entry;
          }
        }
        enqueue(entry) {
          let sentinel = this._sentinel;
          if (entry._prev && entry._next) {
            unlink(entry);
          }
          entry._next = sentinel._next;
          sentinel._next._prev = entry;
          sentinel._next = entry;
          entry._prev = sentinel;
        }
        toString() {
          let strs = [];
          let sentinel = this._sentinel;
          let curr = sentinel._prev;
          while (curr !== sentinel) {
            strs.push(JSON.stringify(curr, filterOutLinks));
            curr = curr._prev;
          }
          return "[" + strs.join(", ") + "]";
        }
      };
      function unlink(entry) {
        entry._prev._next = entry._next;
        entry._next._prev = entry._prev;
        delete entry._next;
        delete entry._prev;
      }
      function filterOutLinks(k, v) {
        if (k !== "_next" && k !== "_prev") {
          return v;
        }
      }
      module.exports = List;
    }
  });

  // node_modules/@dagrejs/dagre/lib/greedy-fas.js
  var require_greedy_fas = __commonJS({
    "node_modules/@dagrejs/dagre/lib/greedy-fas.js"(exports, module) {
      var Graph = require_graphlib().Graph;
      var List = require_list();
      module.exports = greedyFAS;
      var DEFAULT_WEIGHT_FN = () => 1;
      function greedyFAS(g, weightFn) {
        if (g.nodeCount() <= 1) {
          return [];
        }
        let state = buildState(g, weightFn || DEFAULT_WEIGHT_FN);
        let results = doGreedyFAS(state.graph, state.buckets, state.zeroIdx);
        return results.flatMap((e) => g.outEdges(e.v, e.w));
      }
      function doGreedyFAS(g, buckets, zeroIdx) {
        let results = [];
        let sources = buckets[buckets.length - 1];
        let sinks = buckets[0];
        let entry;
        while (g.nodeCount()) {
          while (entry = sinks.dequeue()) {
            removeNode(g, buckets, zeroIdx, entry);
          }
          while (entry = sources.dequeue()) {
            removeNode(g, buckets, zeroIdx, entry);
          }
          if (g.nodeCount()) {
            for (let i = buckets.length - 2; i > 0; --i) {
              entry = buckets[i].dequeue();
              if (entry) {
                results = results.concat(removeNode(g, buckets, zeroIdx, entry, true));
                break;
              }
            }
          }
        }
        return results;
      }
      function removeNode(g, buckets, zeroIdx, entry, collectPredecessors) {
        let results = collectPredecessors ? [] : void 0;
        g.inEdges(entry.v).forEach((edge) => {
          let weight = g.edge(edge);
          let uEntry = g.node(edge.v);
          if (collectPredecessors) {
            results.push({ v: edge.v, w: edge.w });
          }
          uEntry.out -= weight;
          assignBucket(buckets, zeroIdx, uEntry);
        });
        g.outEdges(entry.v).forEach((edge) => {
          let weight = g.edge(edge);
          let w = edge.w;
          let wEntry = g.node(w);
          wEntry["in"] -= weight;
          assignBucket(buckets, zeroIdx, wEntry);
        });
        g.removeNode(entry.v);
        return results;
      }
      function buildState(g, weightFn) {
        let fasGraph = new Graph();
        let maxIn = 0;
        let maxOut = 0;
        g.nodes().forEach((v) => {
          fasGraph.setNode(v, { v, "in": 0, out: 0 });
        });
        g.edges().forEach((e) => {
          let prevWeight = fasGraph.edge(e.v, e.w) || 0;
          let weight = weightFn(e);
          let edgeWeight = prevWeight + weight;
          fasGraph.setEdge(e.v, e.w, edgeWeight);
          maxOut = Math.max(maxOut, fasGraph.node(e.v).out += weight);
          maxIn = Math.max(maxIn, fasGraph.node(e.w)["in"] += weight);
        });
        let buckets = range(maxOut + maxIn + 3).map(() => new List());
        let zeroIdx = maxIn + 1;
        fasGraph.nodes().forEach((v) => {
          assignBucket(buckets, zeroIdx, fasGraph.node(v));
        });
        return { graph: fasGraph, buckets, zeroIdx };
      }
      function assignBucket(buckets, zeroIdx, entry) {
        if (!entry.out) {
          buckets[0].enqueue(entry);
        } else if (!entry["in"]) {
          buckets[buckets.length - 1].enqueue(entry);
        } else {
          buckets[entry.out - entry["in"] + zeroIdx].enqueue(entry);
        }
      }
      function range(limit) {
        const range2 = [];
        for (let i = 0; i < limit; i++) {
          range2.push(i);
        }
        return range2;
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/util.js
  var require_util = __commonJS({
    "node_modules/@dagrejs/dagre/lib/util.js"(exports, module) {
      "use strict";
      var Graph = require_graphlib().Graph;
      module.exports = {
        addBorderNode,
        addDummyNode,
        applyWithChunking,
        asNonCompoundGraph,
        buildLayerMatrix,
        intersectRect,
        mapValues,
        maxRank,
        normalizeRanks,
        notime,
        partition,
        pick,
        predecessorWeights,
        range,
        removeEmptyRanks,
        simplify,
        successorWeights,
        time,
        uniqueId,
        zipObject
      };
      function addDummyNode(g, type, attrs, name) {
        var v = name;
        while (g.hasNode(v)) {
          v = uniqueId(name);
        }
        attrs.dummy = type;
        g.setNode(v, attrs);
        return v;
      }
      function simplify(g) {
        let simplified = new Graph().setGraph(g.graph());
        g.nodes().forEach((v) => simplified.setNode(v, g.node(v)));
        g.edges().forEach((e) => {
          let simpleLabel = simplified.edge(e.v, e.w) || { weight: 0, minlen: 1 };
          let label = g.edge(e);
          simplified.setEdge(e.v, e.w, {
            weight: simpleLabel.weight + label.weight,
            minlen: Math.max(simpleLabel.minlen, label.minlen)
          });
        });
        return simplified;
      }
      function asNonCompoundGraph(g) {
        let simplified = new Graph({ multigraph: g.isMultigraph() }).setGraph(g.graph());
        g.nodes().forEach((v) => {
          if (!g.children(v).length) {
            simplified.setNode(v, g.node(v));
          }
        });
        g.edges().forEach((e) => {
          simplified.setEdge(e, g.edge(e));
        });
        return simplified;
      }
      function successorWeights(g) {
        let weightMap = g.nodes().map((v) => {
          let sucs = {};
          g.outEdges(v).forEach((e) => {
            sucs[e.w] = (sucs[e.w] || 0) + g.edge(e).weight;
          });
          return sucs;
        });
        return zipObject(g.nodes(), weightMap);
      }
      function predecessorWeights(g) {
        let weightMap = g.nodes().map((v) => {
          let preds = {};
          g.inEdges(v).forEach((e) => {
            preds[e.v] = (preds[e.v] || 0) + g.edge(e).weight;
          });
          return preds;
        });
        return zipObject(g.nodes(), weightMap);
      }
      function intersectRect(rect, point) {
        let x = rect.x;
        let y = rect.y;
        let dx = point.x - x;
        let dy = point.y - y;
        let w = rect.width / 2;
        let h = rect.height / 2;
        if (!dx && !dy) {
          throw new Error("Not possible to find intersection inside of the rectangle");
        }
        let sx, sy;
        if (Math.abs(dy) * w > Math.abs(dx) * h) {
          if (dy < 0) {
            h = -h;
          }
          sx = h * dx / dy;
          sy = h;
        } else {
          if (dx < 0) {
            w = -w;
          }
          sx = w;
          sy = w * dy / dx;
        }
        return { x: x + sx, y: y + sy };
      }
      function buildLayerMatrix(g) {
        let layering = range(maxRank(g) + 1).map(() => []);
        g.nodes().forEach((v) => {
          let node = g.node(v);
          let rank = node.rank;
          if (rank !== void 0) {
            layering[rank][node.order] = v;
          }
        });
        return layering;
      }
      function normalizeRanks(g) {
        let nodeRanks = g.nodes().map((v) => {
          let rank = g.node(v).rank;
          if (rank === void 0) {
            return Number.MAX_VALUE;
          }
          return rank;
        });
        let min = applyWithChunking(Math.min, nodeRanks);
        g.nodes().forEach((v) => {
          let node = g.node(v);
          if (Object.hasOwn(node, "rank")) {
            node.rank -= min;
          }
        });
      }
      function removeEmptyRanks(g) {
        let nodeRanks = g.nodes().map((v) => g.node(v).rank);
        let offset = applyWithChunking(Math.min, nodeRanks);
        let layers = [];
        g.nodes().forEach((v) => {
          let rank = g.node(v).rank - offset;
          if (!layers[rank]) {
            layers[rank] = [];
          }
          layers[rank].push(v);
        });
        let delta = 0;
        let nodeRankFactor = g.graph().nodeRankFactor;
        Array.from(layers).forEach((vs, i) => {
          if (vs === void 0 && i % nodeRankFactor !== 0) {
            --delta;
          } else if (vs !== void 0 && delta) {
            vs.forEach((v) => g.node(v).rank += delta);
          }
        });
      }
      function addBorderNode(g, prefix, rank, order) {
        let node = {
          width: 0,
          height: 0
        };
        if (arguments.length >= 4) {
          node.rank = rank;
          node.order = order;
        }
        return addDummyNode(g, "border", node, prefix);
      }
      function splitToChunks(array, chunkSize = CHUNKING_THRESHOLD) {
        const chunks = [];
        for (let i = 0; i < array.length; i += chunkSize) {
          const chunk = array.slice(i, i + chunkSize);
          chunks.push(chunk);
        }
        return chunks;
      }
      var CHUNKING_THRESHOLD = 65535;
      function applyWithChunking(fn, argsArray) {
        if (argsArray.length > CHUNKING_THRESHOLD) {
          const chunks = splitToChunks(argsArray);
          return fn.apply(null, chunks.map((chunk) => fn.apply(null, chunk)));
        } else {
          return fn.apply(null, argsArray);
        }
      }
      function maxRank(g) {
        const nodes = g.nodes();
        const nodeRanks = nodes.map((v) => {
          let rank = g.node(v).rank;
          if (rank === void 0) {
            return Number.MIN_VALUE;
          }
          return rank;
        });
        return applyWithChunking(Math.max, nodeRanks);
      }
      function partition(collection, fn) {
        let result = { lhs: [], rhs: [] };
        collection.forEach((value) => {
          if (fn(value)) {
            result.lhs.push(value);
          } else {
            result.rhs.push(value);
          }
        });
        return result;
      }
      function time(name, fn) {
        let start = Date.now();
        try {
          return fn();
        } finally {
          console.log(name + " time: " + (Date.now() - start) + "ms");
        }
      }
      function notime(name, fn) {
        return fn();
      }
      var idCounter2 = 0;
      function uniqueId(prefix) {
        var id = ++idCounter2;
        return prefix + ("" + id);
      }
      function range(start, limit, step = 1) {
        if (limit == null) {
          limit = start;
          start = 0;
        }
        let endCon = (i) => i < limit;
        if (step < 0) {
          endCon = (i) => limit < i;
        }
        const range2 = [];
        for (let i = start; endCon(i); i += step) {
          range2.push(i);
        }
        return range2;
      }
      function pick(source, keys) {
        const dest = {};
        for (const key2 of keys) {
          if (source[key2] !== void 0) {
            dest[key2] = source[key2];
          }
        }
        return dest;
      }
      function mapValues(obj, funcOrProp) {
        let func = funcOrProp;
        if (typeof funcOrProp === "string") {
          func = (val) => val[funcOrProp];
        }
        return Object.entries(obj).reduce((acc, [k, v]) => {
          acc[k] = func(v, k);
          return acc;
        }, {});
      }
      function zipObject(props, values) {
        return props.reduce((acc, key2, i) => {
          acc[key2] = values[i];
          return acc;
        }, {});
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/acyclic.js
  var require_acyclic = __commonJS({
    "node_modules/@dagrejs/dagre/lib/acyclic.js"(exports, module) {
      "use strict";
      var greedyFAS = require_greedy_fas();
      var uniqueId = require_util().uniqueId;
      module.exports = {
        run,
        undo
      };
      function run(g) {
        let fas = g.graph().acyclicer === "greedy" ? greedyFAS(g, weightFn(g)) : dfsFAS(g);
        fas.forEach((e) => {
          let label = g.edge(e);
          g.removeEdge(e);
          label.forwardName = e.name;
          label.reversed = true;
          g.setEdge(e.w, e.v, label, uniqueId("rev"));
        });
        function weightFn(g2) {
          return (e) => {
            return g2.edge(e).weight;
          };
        }
      }
      function dfsFAS(g) {
        let fas = [];
        let stack = {};
        let visited = {};
        function dfs(v) {
          if (Object.hasOwn(visited, v)) {
            return;
          }
          visited[v] = true;
          stack[v] = true;
          g.outEdges(v).forEach((e) => {
            if (Object.hasOwn(stack, e.w)) {
              fas.push(e);
            } else {
              dfs(e.w);
            }
          });
          delete stack[v];
        }
        g.nodes().forEach(dfs);
        return fas;
      }
      function undo(g) {
        g.edges().forEach((e) => {
          let label = g.edge(e);
          if (label.reversed) {
            g.removeEdge(e);
            let forwardName = label.forwardName;
            delete label.reversed;
            delete label.forwardName;
            g.setEdge(e.w, e.v, label, forwardName);
          }
        });
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/normalize.js
  var require_normalize = __commonJS({
    "node_modules/@dagrejs/dagre/lib/normalize.js"(exports, module) {
      "use strict";
      var util = require_util();
      module.exports = {
        run,
        undo
      };
      function run(g) {
        g.graph().dummyChains = [];
        g.edges().forEach((edge) => normalizeEdge(g, edge));
      }
      function normalizeEdge(g, e) {
        let v = e.v;
        let vRank = g.node(v).rank;
        let w = e.w;
        let wRank = g.node(w).rank;
        let name = e.name;
        let edgeLabel = g.edge(e);
        let labelRank = edgeLabel.labelRank;
        if (wRank === vRank + 1) return;
        g.removeEdge(e);
        let dummy, attrs, i;
        for (i = 0, ++vRank; vRank < wRank; ++i, ++vRank) {
          edgeLabel.points = [];
          attrs = {
            width: 0,
            height: 0,
            edgeLabel,
            edgeObj: e,
            rank: vRank
          };
          dummy = util.addDummyNode(g, "edge", attrs, "_d");
          if (vRank === labelRank) {
            attrs.width = edgeLabel.width;
            attrs.height = edgeLabel.height;
            attrs.dummy = "edge-label";
            attrs.labelpos = edgeLabel.labelpos;
          }
          g.setEdge(v, dummy, { weight: edgeLabel.weight }, name);
          if (i === 0) {
            g.graph().dummyChains.push(dummy);
          }
          v = dummy;
        }
        g.setEdge(v, w, { weight: edgeLabel.weight }, name);
      }
      function undo(g) {
        g.graph().dummyChains.forEach((v) => {
          let node = g.node(v);
          let origLabel = node.edgeLabel;
          let w;
          g.setEdge(node.edgeObj, origLabel);
          while (node.dummy) {
            w = g.successors(v)[0];
            g.removeNode(v);
            origLabel.points.push({ x: node.x, y: node.y });
            if (node.dummy === "edge-label") {
              origLabel.x = node.x;
              origLabel.y = node.y;
              origLabel.width = node.width;
              origLabel.height = node.height;
            }
            v = w;
            node = g.node(v);
          }
        });
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/rank/util.js
  var require_util2 = __commonJS({
    "node_modules/@dagrejs/dagre/lib/rank/util.js"(exports, module) {
      "use strict";
      var { applyWithChunking } = require_util();
      module.exports = {
        longestPath,
        slack
      };
      function longestPath(g) {
        var visited = {};
        function dfs(v) {
          var label = g.node(v);
          if (Object.hasOwn(visited, v)) {
            return label.rank;
          }
          visited[v] = true;
          let outEdgesMinLens = g.outEdges(v).map((e) => {
            if (e == null) {
              return Number.POSITIVE_INFINITY;
            }
            return dfs(e.w) - g.edge(e).minlen;
          });
          var rank = applyWithChunking(Math.min, outEdgesMinLens);
          if (rank === Number.POSITIVE_INFINITY) {
            rank = 0;
          }
          return label.rank = rank;
        }
        g.sources().forEach(dfs);
      }
      function slack(g, e) {
        return g.node(e.w).rank - g.node(e.v).rank - g.edge(e).minlen;
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/rank/feasible-tree.js
  var require_feasible_tree = __commonJS({
    "node_modules/@dagrejs/dagre/lib/rank/feasible-tree.js"(exports, module) {
      "use strict";
      var Graph = require_graphlib().Graph;
      var slack = require_util2().slack;
      module.exports = feasibleTree;
      function feasibleTree(g) {
        var t = new Graph({ directed: false });
        var start = g.nodes()[0];
        var size = g.nodeCount();
        t.setNode(start, {});
        var edge, delta;
        while (tightTree(t, g) < size) {
          edge = findMinSlackEdge(t, g);
          delta = t.hasNode(edge.v) ? slack(g, edge) : -slack(g, edge);
          shiftRanks(t, g, delta);
        }
        return t;
      }
      function tightTree(t, g) {
        function dfs(v) {
          g.nodeEdges(v).forEach((e) => {
            var edgeV = e.v, w = v === edgeV ? e.w : edgeV;
            if (!t.hasNode(w) && !slack(g, e)) {
              t.setNode(w, {});
              t.setEdge(v, w, {});
              dfs(w);
            }
          });
        }
        t.nodes().forEach(dfs);
        return t.nodeCount();
      }
      function findMinSlackEdge(t, g) {
        const edges = g.edges();
        return edges.reduce((acc, edge) => {
          let edgeSlack = Number.POSITIVE_INFINITY;
          if (t.hasNode(edge.v) !== t.hasNode(edge.w)) {
            edgeSlack = slack(g, edge);
          }
          if (edgeSlack < acc[0]) {
            return [edgeSlack, edge];
          }
          return acc;
        }, [Number.POSITIVE_INFINITY, null])[1];
      }
      function shiftRanks(t, g, delta) {
        t.nodes().forEach((v) => g.node(v).rank += delta);
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/rank/network-simplex.js
  var require_network_simplex = __commonJS({
    "node_modules/@dagrejs/dagre/lib/rank/network-simplex.js"(exports, module) {
      "use strict";
      var feasibleTree = require_feasible_tree();
      var slack = require_util2().slack;
      var initRank = require_util2().longestPath;
      var preorder = require_graphlib().alg.preorder;
      var postorder = require_graphlib().alg.postorder;
      var simplify = require_util().simplify;
      module.exports = networkSimplex;
      networkSimplex.initLowLimValues = initLowLimValues;
      networkSimplex.initCutValues = initCutValues;
      networkSimplex.calcCutValue = calcCutValue;
      networkSimplex.leaveEdge = leaveEdge;
      networkSimplex.enterEdge = enterEdge;
      networkSimplex.exchangeEdges = exchangeEdges;
      function networkSimplex(g) {
        g = simplify(g);
        initRank(g);
        var t = feasibleTree(g);
        initLowLimValues(t);
        initCutValues(t, g);
        var e, f;
        while (e = leaveEdge(t)) {
          f = enterEdge(t, g, e);
          exchangeEdges(t, g, e, f);
        }
      }
      function initCutValues(t, g) {
        var vs = postorder(t, t.nodes());
        vs = vs.slice(0, vs.length - 1);
        vs.forEach((v) => assignCutValue(t, g, v));
      }
      function assignCutValue(t, g, child) {
        var childLab = t.node(child);
        var parent = childLab.parent;
        t.edge(child, parent).cutvalue = calcCutValue(t, g, child);
      }
      function calcCutValue(t, g, child) {
        var childLab = t.node(child);
        var parent = childLab.parent;
        var childIsTail = true;
        var graphEdge = g.edge(child, parent);
        var cutValue = 0;
        if (!graphEdge) {
          childIsTail = false;
          graphEdge = g.edge(parent, child);
        }
        cutValue = graphEdge.weight;
        g.nodeEdges(child).forEach((e) => {
          var isOutEdge = e.v === child, other = isOutEdge ? e.w : e.v;
          if (other !== parent) {
            var pointsToHead = isOutEdge === childIsTail, otherWeight = g.edge(e).weight;
            cutValue += pointsToHead ? otherWeight : -otherWeight;
            if (isTreeEdge(t, child, other)) {
              var otherCutValue = t.edge(child, other).cutvalue;
              cutValue += pointsToHead ? -otherCutValue : otherCutValue;
            }
          }
        });
        return cutValue;
      }
      function initLowLimValues(tree, root) {
        if (arguments.length < 2) {
          root = tree.nodes()[0];
        }
        dfsAssignLowLim(tree, {}, 1, root);
      }
      function dfsAssignLowLim(tree, visited, nextLim, v, parent) {
        var low = nextLim;
        var label = tree.node(v);
        visited[v] = true;
        tree.neighbors(v).forEach((w) => {
          if (!Object.hasOwn(visited, w)) {
            nextLim = dfsAssignLowLim(tree, visited, nextLim, w, v);
          }
        });
        label.low = low;
        label.lim = nextLim++;
        if (parent) {
          label.parent = parent;
        } else {
          delete label.parent;
        }
        return nextLim;
      }
      function leaveEdge(tree) {
        return tree.edges().find((e) => tree.edge(e).cutvalue < 0);
      }
      function enterEdge(t, g, edge) {
        var v = edge.v;
        var w = edge.w;
        if (!g.hasEdge(v, w)) {
          v = edge.w;
          w = edge.v;
        }
        var vLabel = t.node(v);
        var wLabel = t.node(w);
        var tailLabel = vLabel;
        var flip = false;
        if (vLabel.lim > wLabel.lim) {
          tailLabel = wLabel;
          flip = true;
        }
        var candidates = g.edges().filter((edge2) => {
          return flip === isDescendant(t, t.node(edge2.v), tailLabel) && flip !== isDescendant(t, t.node(edge2.w), tailLabel);
        });
        return candidates.reduce((acc, edge2) => {
          if (slack(g, edge2) < slack(g, acc)) {
            return edge2;
          }
          return acc;
        });
      }
      function exchangeEdges(t, g, e, f) {
        var v = e.v;
        var w = e.w;
        t.removeEdge(v, w);
        t.setEdge(f.v, f.w, {});
        initLowLimValues(t);
        initCutValues(t, g);
        updateRanks(t, g);
      }
      function updateRanks(t, g) {
        var root = t.nodes().find((v) => !g.node(v).parent);
        var vs = preorder(t, root);
        vs = vs.slice(1);
        vs.forEach((v) => {
          var parent = t.node(v).parent, edge = g.edge(v, parent), flipped = false;
          if (!edge) {
            edge = g.edge(parent, v);
            flipped = true;
          }
          g.node(v).rank = g.node(parent).rank + (flipped ? edge.minlen : -edge.minlen);
        });
      }
      function isTreeEdge(tree, u, v) {
        return tree.hasEdge(u, v);
      }
      function isDescendant(tree, vLabel, rootLabel) {
        return rootLabel.low <= vLabel.lim && vLabel.lim <= rootLabel.lim;
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/rank/index.js
  var require_rank = __commonJS({
    "node_modules/@dagrejs/dagre/lib/rank/index.js"(exports, module) {
      "use strict";
      var rankUtil = require_util2();
      var longestPath = rankUtil.longestPath;
      var feasibleTree = require_feasible_tree();
      var networkSimplex = require_network_simplex();
      module.exports = rank;
      function rank(g) {
        var ranker = g.graph().ranker;
        if (ranker instanceof Function) {
          return ranker(g);
        }
        switch (g.graph().ranker) {
          case "network-simplex":
            networkSimplexRanker(g);
            break;
          case "tight-tree":
            tightTreeRanker(g);
            break;
          case "longest-path":
            longestPathRanker(g);
            break;
          case "none":
            break;
          default:
            networkSimplexRanker(g);
        }
      }
      var longestPathRanker = longestPath;
      function tightTreeRanker(g) {
        longestPath(g);
        feasibleTree(g);
      }
      function networkSimplexRanker(g) {
        networkSimplex(g);
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/parent-dummy-chains.js
  var require_parent_dummy_chains = __commonJS({
    "node_modules/@dagrejs/dagre/lib/parent-dummy-chains.js"(exports, module) {
      module.exports = parentDummyChains;
      function parentDummyChains(g) {
        let postorderNums = postorder(g);
        g.graph().dummyChains.forEach((v) => {
          let node = g.node(v);
          let edgeObj = node.edgeObj;
          let pathData = findPath(g, postorderNums, edgeObj.v, edgeObj.w);
          let path = pathData.path;
          let lca = pathData.lca;
          let pathIdx = 0;
          let pathV = path[pathIdx];
          let ascending = true;
          while (v !== edgeObj.w) {
            node = g.node(v);
            if (ascending) {
              while ((pathV = path[pathIdx]) !== lca && g.node(pathV).maxRank < node.rank) {
                pathIdx++;
              }
              if (pathV === lca) {
                ascending = false;
              }
            }
            if (!ascending) {
              while (pathIdx < path.length - 1 && g.node(pathV = path[pathIdx + 1]).minRank <= node.rank) {
                pathIdx++;
              }
              pathV = path[pathIdx];
            }
            g.setParent(v, pathV);
            v = g.successors(v)[0];
          }
        });
      }
      function findPath(g, postorderNums, v, w) {
        let vPath = [];
        let wPath = [];
        let low = Math.min(postorderNums[v].low, postorderNums[w].low);
        let lim = Math.max(postorderNums[v].lim, postorderNums[w].lim);
        let parent;
        let lca;
        parent = v;
        do {
          parent = g.parent(parent);
          vPath.push(parent);
        } while (parent && (postorderNums[parent].low > low || lim > postorderNums[parent].lim));
        lca = parent;
        parent = w;
        while ((parent = g.parent(parent)) !== lca) {
          wPath.push(parent);
        }
        return { path: vPath.concat(wPath.reverse()), lca };
      }
      function postorder(g) {
        let result = {};
        let lim = 0;
        function dfs(v) {
          let low = lim;
          g.children(v).forEach(dfs);
          result[v] = { low, lim: lim++ };
        }
        g.children().forEach(dfs);
        return result;
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/nesting-graph.js
  var require_nesting_graph = __commonJS({
    "node_modules/@dagrejs/dagre/lib/nesting-graph.js"(exports, module) {
      var util = require_util();
      module.exports = {
        run,
        cleanup
      };
      function run(g) {
        let root = util.addDummyNode(g, "root", {}, "_root");
        let depths = treeDepths(g);
        let depthsArr = Object.values(depths);
        let height = util.applyWithChunking(Math.max, depthsArr) - 1;
        let nodeSep = 2 * height + 1;
        g.graph().nestingRoot = root;
        g.edges().forEach((e) => g.edge(e).minlen *= nodeSep);
        let weight = sumWeights(g) + 1;
        g.children().forEach((child) => dfs(g, root, nodeSep, weight, height, depths, child));
        g.graph().nodeRankFactor = nodeSep;
      }
      function dfs(g, root, nodeSep, weight, height, depths, v) {
        let children = g.children(v);
        if (!children.length) {
          if (v !== root) {
            g.setEdge(root, v, { weight: 0, minlen: nodeSep });
          }
          return;
        }
        let top = util.addBorderNode(g, "_bt");
        let bottom = util.addBorderNode(g, "_bb");
        let label = g.node(v);
        g.setParent(top, v);
        label.borderTop = top;
        g.setParent(bottom, v);
        label.borderBottom = bottom;
        children.forEach((child) => {
          dfs(g, root, nodeSep, weight, height, depths, child);
          let childNode = g.node(child);
          let childTop = childNode.borderTop ? childNode.borderTop : child;
          let childBottom = childNode.borderBottom ? childNode.borderBottom : child;
          let thisWeight = childNode.borderTop ? weight : 2 * weight;
          let minlen = childTop !== childBottom ? 1 : height - depths[v] + 1;
          g.setEdge(top, childTop, {
            weight: thisWeight,
            minlen,
            nestingEdge: true
          });
          g.setEdge(childBottom, bottom, {
            weight: thisWeight,
            minlen,
            nestingEdge: true
          });
        });
        if (!g.parent(v)) {
          g.setEdge(root, top, { weight: 0, minlen: height + depths[v] });
        }
      }
      function treeDepths(g) {
        var depths = {};
        function dfs2(v, depth) {
          var children = g.children(v);
          if (children && children.length) {
            children.forEach((child) => dfs2(child, depth + 1));
          }
          depths[v] = depth;
        }
        g.children().forEach((v) => dfs2(v, 1));
        return depths;
      }
      function sumWeights(g) {
        return g.edges().reduce((acc, e) => acc + g.edge(e).weight, 0);
      }
      function cleanup(g) {
        var graphLabel = g.graph();
        g.removeNode(graphLabel.nestingRoot);
        delete graphLabel.nestingRoot;
        g.edges().forEach((e) => {
          var edge = g.edge(e);
          if (edge.nestingEdge) {
            g.removeEdge(e);
          }
        });
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/add-border-segments.js
  var require_add_border_segments = __commonJS({
    "node_modules/@dagrejs/dagre/lib/add-border-segments.js"(exports, module) {
      var util = require_util();
      module.exports = addBorderSegments;
      function addBorderSegments(g) {
        function dfs(v) {
          let children = g.children(v);
          let node = g.node(v);
          if (children.length) {
            children.forEach(dfs);
          }
          if (Object.hasOwn(node, "minRank")) {
            node.borderLeft = [];
            node.borderRight = [];
            for (let rank = node.minRank, maxRank = node.maxRank + 1; rank < maxRank; ++rank) {
              addBorderNode(g, "borderLeft", "_bl", v, node, rank);
              addBorderNode(g, "borderRight", "_br", v, node, rank);
            }
          }
        }
        g.children().forEach(dfs);
      }
      function addBorderNode(g, prop, prefix, sg, sgNode, rank) {
        let label = { width: 0, height: 0, rank, borderType: prop };
        let prev = sgNode[prop][rank - 1];
        let curr = util.addDummyNode(g, "border", label, prefix);
        sgNode[prop][rank] = curr;
        g.setParent(curr, sg);
        if (prev) {
          g.setEdge(prev, curr, { weight: 1 });
        }
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/coordinate-system.js
  var require_coordinate_system = __commonJS({
    "node_modules/@dagrejs/dagre/lib/coordinate-system.js"(exports, module) {
      "use strict";
      module.exports = {
        adjust,
        undo
      };
      function adjust(g) {
        let rankDir = g.graph().rankdir.toLowerCase();
        if (rankDir === "lr" || rankDir === "rl") {
          swapWidthHeight(g);
        }
      }
      function undo(g) {
        let rankDir = g.graph().rankdir.toLowerCase();
        if (rankDir === "bt" || rankDir === "rl") {
          reverseY(g);
        }
        if (rankDir === "lr" || rankDir === "rl") {
          swapXY(g);
          swapWidthHeight(g);
        }
      }
      function swapWidthHeight(g) {
        g.nodes().forEach((v) => swapWidthHeightOne(g.node(v)));
        g.edges().forEach((e) => swapWidthHeightOne(g.edge(e)));
      }
      function swapWidthHeightOne(attrs) {
        let w = attrs.width;
        attrs.width = attrs.height;
        attrs.height = w;
      }
      function reverseY(g) {
        g.nodes().forEach((v) => reverseYOne(g.node(v)));
        g.edges().forEach((e) => {
          let edge = g.edge(e);
          edge.points.forEach(reverseYOne);
          if (Object.hasOwn(edge, "y")) {
            reverseYOne(edge);
          }
        });
      }
      function reverseYOne(attrs) {
        attrs.y = -attrs.y;
      }
      function swapXY(g) {
        g.nodes().forEach((v) => swapXYOne(g.node(v)));
        g.edges().forEach((e) => {
          let edge = g.edge(e);
          edge.points.forEach(swapXYOne);
          if (Object.hasOwn(edge, "x")) {
            swapXYOne(edge);
          }
        });
      }
      function swapXYOne(attrs) {
        let x = attrs.x;
        attrs.x = attrs.y;
        attrs.y = x;
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/order/init-order.js
  var require_init_order = __commonJS({
    "node_modules/@dagrejs/dagre/lib/order/init-order.js"(exports, module) {
      "use strict";
      var util = require_util();
      module.exports = initOrder;
      function initOrder(g) {
        let visited = {};
        let simpleNodes = g.nodes().filter((v) => !g.children(v).length);
        let simpleNodesRanks = simpleNodes.map((v) => g.node(v).rank);
        let maxRank = util.applyWithChunking(Math.max, simpleNodesRanks);
        let layers = util.range(maxRank + 1).map(() => []);
        function dfs(v) {
          if (visited[v]) return;
          visited[v] = true;
          let node = g.node(v);
          layers[node.rank].push(v);
          g.successors(v).forEach(dfs);
        }
        let orderedVs = simpleNodes.sort((a, b) => g.node(a).rank - g.node(b).rank);
        orderedVs.forEach(dfs);
        return layers;
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/order/cross-count.js
  var require_cross_count = __commonJS({
    "node_modules/@dagrejs/dagre/lib/order/cross-count.js"(exports, module) {
      "use strict";
      var zipObject = require_util().zipObject;
      module.exports = crossCount;
      function crossCount(g, layering) {
        let cc = 0;
        for (let i = 1; i < layering.length; ++i) {
          cc += twoLayerCrossCount(g, layering[i - 1], layering[i]);
        }
        return cc;
      }
      function twoLayerCrossCount(g, northLayer, southLayer) {
        let southPos = zipObject(southLayer, southLayer.map((v, i) => i));
        let southEntries = northLayer.flatMap((v) => {
          return g.outEdges(v).map((e) => {
            return { pos: southPos[e.w], weight: g.edge(e).weight };
          }).sort((a, b) => a.pos - b.pos);
        });
        let firstIndex = 1;
        while (firstIndex < southLayer.length) firstIndex <<= 1;
        let treeSize = 2 * firstIndex - 1;
        firstIndex -= 1;
        let tree = new Array(treeSize).fill(0);
        let cc = 0;
        southEntries.forEach((entry) => {
          let index = entry.pos + firstIndex;
          tree[index] += entry.weight;
          let weightSum = 0;
          while (index > 0) {
            if (index % 2) {
              weightSum += tree[index + 1];
            }
            index = index - 1 >> 1;
            tree[index] += entry.weight;
          }
          cc += entry.weight * weightSum;
        });
        return cc;
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/order/barycenter.js
  var require_barycenter = __commonJS({
    "node_modules/@dagrejs/dagre/lib/order/barycenter.js"(exports, module) {
      module.exports = barycenter;
      function barycenter(g, movable = []) {
        return movable.map((v) => {
          let inV = g.inEdges(v);
          if (!inV.length) {
            return { v };
          } else {
            let result = inV.reduce((acc, e) => {
              let edge = g.edge(e), nodeU = g.node(e.v);
              return {
                sum: acc.sum + edge.weight * nodeU.order,
                weight: acc.weight + edge.weight
              };
            }, { sum: 0, weight: 0 });
            return {
              v,
              barycenter: result.sum / result.weight,
              weight: result.weight
            };
          }
        });
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/order/resolve-conflicts.js
  var require_resolve_conflicts = __commonJS({
    "node_modules/@dagrejs/dagre/lib/order/resolve-conflicts.js"(exports, module) {
      "use strict";
      var util = require_util();
      module.exports = resolveConflicts;
      function resolveConflicts(entries, cg) {
        let mappedEntries = {};
        entries.forEach((entry, i) => {
          let tmp = mappedEntries[entry.v] = {
            indegree: 0,
            "in": [],
            out: [],
            vs: [entry.v],
            i
          };
          if (entry.barycenter !== void 0) {
            tmp.barycenter = entry.barycenter;
            tmp.weight = entry.weight;
          }
        });
        cg.edges().forEach((e) => {
          let entryV = mappedEntries[e.v];
          let entryW = mappedEntries[e.w];
          if (entryV !== void 0 && entryW !== void 0) {
            entryW.indegree++;
            entryV.out.push(mappedEntries[e.w]);
          }
        });
        let sourceSet = Object.values(mappedEntries).filter((entry) => !entry.indegree);
        return doResolveConflicts(sourceSet);
      }
      function doResolveConflicts(sourceSet) {
        let entries = [];
        function handleIn(vEntry) {
          return (uEntry) => {
            if (uEntry.merged) {
              return;
            }
            if (uEntry.barycenter === void 0 || vEntry.barycenter === void 0 || uEntry.barycenter >= vEntry.barycenter) {
              mergeEntries(vEntry, uEntry);
            }
          };
        }
        function handleOut(vEntry) {
          return (wEntry) => {
            wEntry["in"].push(vEntry);
            if (--wEntry.indegree === 0) {
              sourceSet.push(wEntry);
            }
          };
        }
        while (sourceSet.length) {
          let entry = sourceSet.pop();
          entries.push(entry);
          entry["in"].reverse().forEach(handleIn(entry));
          entry.out.forEach(handleOut(entry));
        }
        return entries.filter((entry) => !entry.merged).map((entry) => {
          return util.pick(entry, ["vs", "i", "barycenter", "weight"]);
        });
      }
      function mergeEntries(target, source) {
        let sum = 0;
        let weight = 0;
        if (target.weight) {
          sum += target.barycenter * target.weight;
          weight += target.weight;
        }
        if (source.weight) {
          sum += source.barycenter * source.weight;
          weight += source.weight;
        }
        target.vs = source.vs.concat(target.vs);
        target.barycenter = sum / weight;
        target.weight = weight;
        target.i = Math.min(source.i, target.i);
        source.merged = true;
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/order/sort.js
  var require_sort = __commonJS({
    "node_modules/@dagrejs/dagre/lib/order/sort.js"(exports, module) {
      var util = require_util();
      module.exports = sort;
      function sort(entries, biasRight) {
        let parts = util.partition(entries, (entry) => {
          return Object.hasOwn(entry, "barycenter");
        });
        let sortable = parts.lhs, unsortable = parts.rhs.sort((a, b) => b.i - a.i), vs = [], sum = 0, weight = 0, vsIndex = 0;
        sortable.sort(compareWithBias(!!biasRight));
        vsIndex = consumeUnsortable(vs, unsortable, vsIndex);
        sortable.forEach((entry) => {
          vsIndex += entry.vs.length;
          vs.push(entry.vs);
          sum += entry.barycenter * entry.weight;
          weight += entry.weight;
          vsIndex = consumeUnsortable(vs, unsortable, vsIndex);
        });
        let result = { vs: vs.flat(true) };
        if (weight) {
          result.barycenter = sum / weight;
          result.weight = weight;
        }
        return result;
      }
      function consumeUnsortable(vs, unsortable, index) {
        let last;
        while (unsortable.length && (last = unsortable[unsortable.length - 1]).i <= index) {
          unsortable.pop();
          vs.push(last.vs);
          index++;
        }
        return index;
      }
      function compareWithBias(bias) {
        return (entryV, entryW) => {
          if (entryV.barycenter < entryW.barycenter) {
            return -1;
          } else if (entryV.barycenter > entryW.barycenter) {
            return 1;
          }
          return !bias ? entryV.i - entryW.i : entryW.i - entryV.i;
        };
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/order/sort-subgraph.js
  var require_sort_subgraph = __commonJS({
    "node_modules/@dagrejs/dagre/lib/order/sort-subgraph.js"(exports, module) {
      var barycenter = require_barycenter();
      var resolveConflicts = require_resolve_conflicts();
      var sort = require_sort();
      module.exports = sortSubgraph;
      function sortSubgraph(g, v, cg, biasRight) {
        let movable = g.children(v);
        let node = g.node(v);
        let bl = node ? node.borderLeft : void 0;
        let br = node ? node.borderRight : void 0;
        let subgraphs = {};
        if (bl) {
          movable = movable.filter((w) => w !== bl && w !== br);
        }
        let barycenters = barycenter(g, movable);
        barycenters.forEach((entry) => {
          if (g.children(entry.v).length) {
            let subgraphResult = sortSubgraph(g, entry.v, cg, biasRight);
            subgraphs[entry.v] = subgraphResult;
            if (Object.hasOwn(subgraphResult, "barycenter")) {
              mergeBarycenters(entry, subgraphResult);
            }
          }
        });
        let entries = resolveConflicts(barycenters, cg);
        expandSubgraphs(entries, subgraphs);
        let result = sort(entries, biasRight);
        if (bl) {
          result.vs = [bl, result.vs, br].flat(true);
          if (g.predecessors(bl).length) {
            let blPred = g.node(g.predecessors(bl)[0]), brPred = g.node(g.predecessors(br)[0]);
            if (!Object.hasOwn(result, "barycenter")) {
              result.barycenter = 0;
              result.weight = 0;
            }
            result.barycenter = (result.barycenter * result.weight + blPred.order + brPred.order) / (result.weight + 2);
            result.weight += 2;
          }
        }
        return result;
      }
      function expandSubgraphs(entries, subgraphs) {
        entries.forEach((entry) => {
          entry.vs = entry.vs.flatMap((v) => {
            if (subgraphs[v]) {
              return subgraphs[v].vs;
            }
            return v;
          });
        });
      }
      function mergeBarycenters(target, other) {
        if (target.barycenter !== void 0) {
          target.barycenter = (target.barycenter * target.weight + other.barycenter * other.weight) / (target.weight + other.weight);
          target.weight += other.weight;
        } else {
          target.barycenter = other.barycenter;
          target.weight = other.weight;
        }
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/order/build-layer-graph.js
  var require_build_layer_graph = __commonJS({
    "node_modules/@dagrejs/dagre/lib/order/build-layer-graph.js"(exports, module) {
      var Graph = require_graphlib().Graph;
      var util = require_util();
      module.exports = buildLayerGraph;
      function buildLayerGraph(g, rank, relationship, nodesWithRank) {
        if (!nodesWithRank) {
          nodesWithRank = g.nodes();
        }
        let root = createRootNode(g), result = new Graph({ compound: true }).setGraph({ root }).setDefaultNodeLabel((v) => g.node(v));
        nodesWithRank.forEach((v) => {
          let node = g.node(v), parent = g.parent(v);
          if (node.rank === rank || node.minRank <= rank && rank <= node.maxRank) {
            result.setNode(v);
            result.setParent(v, parent || root);
            g[relationship](v).forEach((e) => {
              let u = e.v === v ? e.w : e.v, edge = result.edge(u, v), weight = edge !== void 0 ? edge.weight : 0;
              result.setEdge(u, v, { weight: g.edge(e).weight + weight });
            });
            if (Object.hasOwn(node, "minRank")) {
              result.setNode(v, {
                borderLeft: node.borderLeft[rank],
                borderRight: node.borderRight[rank]
              });
            }
          }
        });
        return result;
      }
      function createRootNode(g) {
        var v;
        while (g.hasNode(v = util.uniqueId("_root"))) ;
        return v;
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/order/add-subgraph-constraints.js
  var require_add_subgraph_constraints = __commonJS({
    "node_modules/@dagrejs/dagre/lib/order/add-subgraph-constraints.js"(exports, module) {
      module.exports = addSubgraphConstraints;
      function addSubgraphConstraints(g, cg, vs) {
        let prev = {}, rootPrev;
        vs.forEach((v) => {
          let child = g.parent(v), parent, prevChild;
          while (child) {
            parent = g.parent(child);
            if (parent) {
              prevChild = prev[parent];
              prev[parent] = child;
            } else {
              prevChild = rootPrev;
              rootPrev = child;
            }
            if (prevChild && prevChild !== child) {
              cg.setEdge(prevChild, child);
              return;
            }
            child = parent;
          }
        });
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/order/index.js
  var require_order = __commonJS({
    "node_modules/@dagrejs/dagre/lib/order/index.js"(exports, module) {
      "use strict";
      var initOrder = require_init_order();
      var crossCount = require_cross_count();
      var sortSubgraph = require_sort_subgraph();
      var buildLayerGraph = require_build_layer_graph();
      var addSubgraphConstraints = require_add_subgraph_constraints();
      var Graph = require_graphlib().Graph;
      var util = require_util();
      module.exports = order;
      function order(g, opts) {
        if (opts && typeof opts.customOrder === "function") {
          opts.customOrder(g, order);
          return;
        }
        let maxRank = util.maxRank(g), downLayerGraphs = buildLayerGraphs(g, util.range(1, maxRank + 1), "inEdges"), upLayerGraphs = buildLayerGraphs(g, util.range(maxRank - 1, -1, -1), "outEdges");
        let layering = initOrder(g);
        assignOrder(g, layering);
        if (opts && opts.disableOptimalOrderHeuristic) {
          return;
        }
        let bestCC = Number.POSITIVE_INFINITY, best;
        for (let i = 0, lastBest = 0; lastBest < 4; ++i, ++lastBest) {
          sweepLayerGraphs(i % 2 ? downLayerGraphs : upLayerGraphs, i % 4 >= 2);
          layering = util.buildLayerMatrix(g);
          let cc = crossCount(g, layering);
          if (cc < bestCC) {
            lastBest = 0;
            best = Object.assign({}, layering);
            bestCC = cc;
          }
        }
        assignOrder(g, best);
      }
      function buildLayerGraphs(g, ranks, relationship) {
        const nodesByRank = /* @__PURE__ */ new Map();
        const addNodeToRank = (rank, node) => {
          if (!nodesByRank.has(rank)) {
            nodesByRank.set(rank, []);
          }
          nodesByRank.get(rank).push(node);
        };
        for (const v of g.nodes()) {
          const node = g.node(v);
          if (typeof node.rank === "number") {
            addNodeToRank(node.rank, v);
          }
          if (typeof node.minRank === "number" && typeof node.maxRank === "number") {
            for (let r = node.minRank; r <= node.maxRank; r++) {
              if (r !== node.rank) {
                addNodeToRank(r, v);
              }
            }
          }
        }
        return ranks.map(function(rank) {
          return buildLayerGraph(g, rank, relationship, nodesByRank.get(rank) || []);
        });
      }
      function sweepLayerGraphs(layerGraphs, biasRight) {
        let cg = new Graph();
        layerGraphs.forEach(function(lg) {
          let root = lg.graph().root;
          let sorted = sortSubgraph(lg, root, cg, biasRight);
          sorted.vs.forEach((v, i) => lg.node(v).order = i);
          addSubgraphConstraints(lg, cg, sorted.vs);
        });
      }
      function assignOrder(g, layering) {
        Object.values(layering).forEach((layer) => layer.forEach((v, i) => g.node(v).order = i));
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/position/bk.js
  var require_bk = __commonJS({
    "node_modules/@dagrejs/dagre/lib/position/bk.js"(exports, module) {
      "use strict";
      var Graph = require_graphlib().Graph;
      var util = require_util();
      module.exports = {
        positionX,
        findType1Conflicts,
        findType2Conflicts,
        addConflict,
        hasConflict,
        verticalAlignment,
        horizontalCompaction,
        alignCoordinates,
        findSmallestWidthAlignment,
        balance
      };
      function findType1Conflicts(g, layering) {
        let conflicts = {};
        function visitLayer(prevLayer, layer) {
          let k0 = 0, scanPos = 0, prevLayerLength = prevLayer.length, lastNode = layer[layer.length - 1];
          layer.forEach((v, i) => {
            let w = findOtherInnerSegmentNode(g, v), k1 = w ? g.node(w).order : prevLayerLength;
            if (w || v === lastNode) {
              layer.slice(scanPos, i + 1).forEach((scanNode) => {
                g.predecessors(scanNode).forEach((u) => {
                  let uLabel = g.node(u), uPos = uLabel.order;
                  if ((uPos < k0 || k1 < uPos) && !(uLabel.dummy && g.node(scanNode).dummy)) {
                    addConflict(conflicts, u, scanNode);
                  }
                });
              });
              scanPos = i + 1;
              k0 = k1;
            }
          });
          return layer;
        }
        layering.length && layering.reduce(visitLayer);
        return conflicts;
      }
      function findType2Conflicts(g, layering) {
        let conflicts = {};
        function scan(south, southPos, southEnd, prevNorthBorder, nextNorthBorder) {
          let v;
          util.range(southPos, southEnd).forEach((i) => {
            v = south[i];
            if (g.node(v).dummy) {
              g.predecessors(v).forEach((u) => {
                let uNode = g.node(u);
                if (uNode.dummy && (uNode.order < prevNorthBorder || uNode.order > nextNorthBorder)) {
                  addConflict(conflicts, u, v);
                }
              });
            }
          });
        }
        function visitLayer(north, south) {
          let prevNorthPos = -1, nextNorthPos, southPos = 0;
          south.forEach((v, southLookahead) => {
            if (g.node(v).dummy === "border") {
              let predecessors = g.predecessors(v);
              if (predecessors.length) {
                nextNorthPos = g.node(predecessors[0]).order;
                scan(south, southPos, southLookahead, prevNorthPos, nextNorthPos);
                southPos = southLookahead;
                prevNorthPos = nextNorthPos;
              }
            }
            scan(south, southPos, south.length, nextNorthPos, north.length);
          });
          return south;
        }
        layering.length && layering.reduce(visitLayer);
        return conflicts;
      }
      function findOtherInnerSegmentNode(g, v) {
        if (g.node(v).dummy) {
          return g.predecessors(v).find((u) => g.node(u).dummy);
        }
      }
      function addConflict(conflicts, v, w) {
        if (v > w) {
          let tmp = v;
          v = w;
          w = tmp;
        }
        let conflictsV = conflicts[v];
        if (!conflictsV) {
          conflicts[v] = conflictsV = {};
        }
        conflictsV[w] = true;
      }
      function hasConflict(conflicts, v, w) {
        if (v > w) {
          let tmp = v;
          v = w;
          w = tmp;
        }
        return !!conflicts[v] && Object.hasOwn(conflicts[v], w);
      }
      function verticalAlignment(g, layering, conflicts, neighborFn) {
        let root = {}, align = {}, pos = {};
        layering.forEach((layer) => {
          layer.forEach((v, order) => {
            root[v] = v;
            align[v] = v;
            pos[v] = order;
          });
        });
        layering.forEach((layer) => {
          let prevIdx = -1;
          layer.forEach((v) => {
            let ws = neighborFn(v);
            if (ws.length) {
              ws = ws.sort((a, b) => pos[a] - pos[b]);
              let mp = (ws.length - 1) / 2;
              for (let i = Math.floor(mp), il = Math.ceil(mp); i <= il; ++i) {
                let w = ws[i];
                if (align[v] === v && prevIdx < pos[w] && !hasConflict(conflicts, v, w)) {
                  align[w] = v;
                  align[v] = root[v] = root[w];
                  prevIdx = pos[w];
                }
              }
            }
          });
        });
        return { root, align };
      }
      function horizontalCompaction(g, layering, root, align, reverseSep) {
        let xs = {}, blockG = buildBlockGraph(g, layering, root, reverseSep), borderType = reverseSep ? "borderLeft" : "borderRight";
        function iterate(setXsFunc, nextNodesFunc) {
          let stack = blockG.nodes();
          let elem = stack.pop();
          let visited = {};
          while (elem) {
            if (visited[elem]) {
              setXsFunc(elem);
            } else {
              visited[elem] = true;
              stack.push(elem);
              stack = stack.concat(nextNodesFunc(elem));
            }
            elem = stack.pop();
          }
        }
        function pass1(elem) {
          xs[elem] = blockG.inEdges(elem).reduce((acc, e) => {
            return Math.max(acc, xs[e.v] + blockG.edge(e));
          }, 0);
        }
        function pass2(elem) {
          let min = blockG.outEdges(elem).reduce((acc, e) => {
            return Math.min(acc, xs[e.w] - blockG.edge(e));
          }, Number.POSITIVE_INFINITY);
          let node = g.node(elem);
          if (min !== Number.POSITIVE_INFINITY && node.borderType !== borderType) {
            xs[elem] = Math.max(xs[elem], min);
          }
        }
        iterate(pass1, blockG.predecessors.bind(blockG));
        iterate(pass2, blockG.successors.bind(blockG));
        Object.keys(align).forEach((v) => xs[v] = xs[root[v]]);
        return xs;
      }
      function buildBlockGraph(g, layering, root, reverseSep) {
        let blockGraph = new Graph(), graphLabel = g.graph(), sepFn = sep(graphLabel.nodesep, graphLabel.edgesep, reverseSep);
        layering.forEach((layer) => {
          let u;
          layer.forEach((v) => {
            let vRoot = root[v];
            blockGraph.setNode(vRoot);
            if (u) {
              var uRoot = root[u], prevMax = blockGraph.edge(uRoot, vRoot);
              blockGraph.setEdge(uRoot, vRoot, Math.max(sepFn(g, v, u), prevMax || 0));
            }
            u = v;
          });
        });
        return blockGraph;
      }
      function findSmallestWidthAlignment(g, xss) {
        return Object.values(xss).reduce((currentMinAndXs, xs) => {
          let max = Number.NEGATIVE_INFINITY;
          let min = Number.POSITIVE_INFINITY;
          Object.entries(xs).forEach(([v, x]) => {
            let halfWidth = width(g, v) / 2;
            max = Math.max(x + halfWidth, max);
            min = Math.min(x - halfWidth, min);
          });
          const newMin = max - min;
          if (newMin < currentMinAndXs[0]) {
            currentMinAndXs = [newMin, xs];
          }
          return currentMinAndXs;
        }, [Number.POSITIVE_INFINITY, null])[1];
      }
      function alignCoordinates(xss, alignTo) {
        let alignToVals = Object.values(alignTo), alignToMin = util.applyWithChunking(Math.min, alignToVals), alignToMax = util.applyWithChunking(Math.max, alignToVals);
        ["u", "d"].forEach((vert) => {
          ["l", "r"].forEach((horiz) => {
            let alignment = vert + horiz, xs = xss[alignment];
            if (xs === alignTo) return;
            let xsVals = Object.values(xs);
            let delta = alignToMin - util.applyWithChunking(Math.min, xsVals);
            if (horiz !== "l") {
              delta = alignToMax - util.applyWithChunking(Math.max, xsVals);
            }
            if (delta) {
              xss[alignment] = util.mapValues(xs, (x) => x + delta);
            }
          });
        });
      }
      function balance(xss, align) {
        return util.mapValues(xss.ul, (num, v) => {
          if (align) {
            return xss[align.toLowerCase()][v];
          } else {
            let xs = Object.values(xss).map((xs2) => xs2[v]).sort((a, b) => a - b);
            return (xs[1] + xs[2]) / 2;
          }
        });
      }
      function positionX(g) {
        let layering = util.buildLayerMatrix(g);
        let conflicts = Object.assign(
          findType1Conflicts(g, layering),
          findType2Conflicts(g, layering)
        );
        let xss = {};
        let adjustedLayering;
        ["u", "d"].forEach((vert) => {
          adjustedLayering = vert === "u" ? layering : Object.values(layering).reverse();
          ["l", "r"].forEach((horiz) => {
            if (horiz === "r") {
              adjustedLayering = adjustedLayering.map((inner) => {
                return Object.values(inner).reverse();
              });
            }
            let neighborFn = (vert === "u" ? g.predecessors : g.successors).bind(g);
            let align = verticalAlignment(g, adjustedLayering, conflicts, neighborFn);
            let xs = horizontalCompaction(
              g,
              adjustedLayering,
              align.root,
              align.align,
              horiz === "r"
            );
            if (horiz === "r") {
              xs = util.mapValues(xs, (x) => -x);
            }
            xss[vert + horiz] = xs;
          });
        });
        let smallestWidth = findSmallestWidthAlignment(g, xss);
        alignCoordinates(xss, smallestWidth);
        return balance(xss, g.graph().align);
      }
      function sep(nodeSep, edgeSep, reverseSep) {
        return (g, v, w) => {
          let vLabel = g.node(v);
          let wLabel = g.node(w);
          let sum = 0;
          let delta;
          sum += vLabel.width / 2;
          if (Object.hasOwn(vLabel, "labelpos")) {
            switch (vLabel.labelpos.toLowerCase()) {
              case "l":
                delta = -vLabel.width / 2;
                break;
              case "r":
                delta = vLabel.width / 2;
                break;
            }
          }
          if (delta) {
            sum += reverseSep ? delta : -delta;
          }
          delta = 0;
          sum += (vLabel.dummy ? edgeSep : nodeSep) / 2;
          sum += (wLabel.dummy ? edgeSep : nodeSep) / 2;
          sum += wLabel.width / 2;
          if (Object.hasOwn(wLabel, "labelpos")) {
            switch (wLabel.labelpos.toLowerCase()) {
              case "l":
                delta = wLabel.width / 2;
                break;
              case "r":
                delta = -wLabel.width / 2;
                break;
            }
          }
          if (delta) {
            sum += reverseSep ? delta : -delta;
          }
          delta = 0;
          return sum;
        };
      }
      function width(g, v) {
        return g.node(v).width;
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/position/index.js
  var require_position = __commonJS({
    "node_modules/@dagrejs/dagre/lib/position/index.js"(exports, module) {
      "use strict";
      var util = require_util();
      var positionX = require_bk().positionX;
      module.exports = position;
      function position(g) {
        g = util.asNonCompoundGraph(g);
        positionY(g);
        Object.entries(positionX(g)).forEach(([v, x]) => g.node(v).x = x);
      }
      function positionY(g) {
        let layering = util.buildLayerMatrix(g);
        let rankSep = g.graph().ranksep;
        let prevY = 0;
        layering.forEach((layer) => {
          const maxHeight = layer.reduce((acc, v) => {
            const height = g.node(v).height;
            if (acc > height) {
              return acc;
            } else {
              return height;
            }
          }, 0);
          layer.forEach((v) => g.node(v).y = prevY + maxHeight / 2);
          prevY += maxHeight + rankSep;
        });
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/layout.js
  var require_layout = __commonJS({
    "node_modules/@dagrejs/dagre/lib/layout.js"(exports, module) {
      "use strict";
      var acyclic = require_acyclic();
      var normalize2 = require_normalize();
      var rank = require_rank();
      var normalizeRanks = require_util().normalizeRanks;
      var parentDummyChains = require_parent_dummy_chains();
      var removeEmptyRanks = require_util().removeEmptyRanks;
      var nestingGraph = require_nesting_graph();
      var addBorderSegments = require_add_border_segments();
      var coordinateSystem = require_coordinate_system();
      var order = require_order();
      var position = require_position();
      var util = require_util();
      var Graph = require_graphlib().Graph;
      module.exports = layout;
      function layout(g, opts) {
        let time = opts && opts.debugTiming ? util.time : util.notime;
        time("layout", () => {
          let layoutGraph = time("  buildLayoutGraph", () => buildLayoutGraph(g));
          time("  runLayout", () => runLayout(layoutGraph, time, opts));
          time("  updateInputGraph", () => updateInputGraph(g, layoutGraph));
        });
      }
      function runLayout(g, time, opts) {
        time("    makeSpaceForEdgeLabels", () => makeSpaceForEdgeLabels(g));
        time("    removeSelfEdges", () => removeSelfEdges(g));
        time("    acyclic", () => acyclic.run(g));
        time("    nestingGraph.run", () => nestingGraph.run(g));
        time("    rank", () => rank(util.asNonCompoundGraph(g)));
        time("    injectEdgeLabelProxies", () => injectEdgeLabelProxies(g));
        time("    removeEmptyRanks", () => removeEmptyRanks(g));
        time("    nestingGraph.cleanup", () => nestingGraph.cleanup(g));
        time("    normalizeRanks", () => normalizeRanks(g));
        time("    assignRankMinMax", () => assignRankMinMax(g));
        time("    removeEdgeLabelProxies", () => removeEdgeLabelProxies(g));
        time("    normalize.run", () => normalize2.run(g));
        time("    parentDummyChains", () => parentDummyChains(g));
        time("    addBorderSegments", () => addBorderSegments(g));
        time("    order", () => order(g, opts));
        time("    insertSelfEdges", () => insertSelfEdges(g));
        time("    adjustCoordinateSystem", () => coordinateSystem.adjust(g));
        time("    position", () => position(g));
        time("    positionSelfEdges", () => positionSelfEdges(g));
        time("    removeBorderNodes", () => removeBorderNodes(g));
        time("    normalize.undo", () => normalize2.undo(g));
        time("    fixupEdgeLabelCoords", () => fixupEdgeLabelCoords(g));
        time("    undoCoordinateSystem", () => coordinateSystem.undo(g));
        time("    translateGraph", () => translateGraph(g));
        time("    assignNodeIntersects", () => assignNodeIntersects(g));
        time("    reversePoints", () => reversePointsForReversedEdges(g));
        time("    acyclic.undo", () => acyclic.undo(g));
      }
      function updateInputGraph(inputGraph, layoutGraph) {
        inputGraph.nodes().forEach((v) => {
          let inputLabel = inputGraph.node(v);
          let layoutLabel = layoutGraph.node(v);
          if (inputLabel) {
            inputLabel.x = layoutLabel.x;
            inputLabel.y = layoutLabel.y;
            inputLabel.rank = layoutLabel.rank;
            if (layoutGraph.children(v).length) {
              inputLabel.width = layoutLabel.width;
              inputLabel.height = layoutLabel.height;
            }
          }
        });
        inputGraph.edges().forEach((e) => {
          let inputLabel = inputGraph.edge(e);
          let layoutLabel = layoutGraph.edge(e);
          inputLabel.points = layoutLabel.points;
          if (Object.hasOwn(layoutLabel, "x")) {
            inputLabel.x = layoutLabel.x;
            inputLabel.y = layoutLabel.y;
          }
        });
        inputGraph.graph().width = layoutGraph.graph().width;
        inputGraph.graph().height = layoutGraph.graph().height;
      }
      var graphNumAttrs = ["nodesep", "edgesep", "ranksep", "marginx", "marginy"];
      var graphDefaults = { ranksep: 50, edgesep: 20, nodesep: 50, rankdir: "tb" };
      var graphAttrs = ["acyclicer", "ranker", "rankdir", "align"];
      var nodeNumAttrs = ["width", "height", "rank"];
      var nodeDefaults = { width: 0, height: 0 };
      var edgeNumAttrs = ["minlen", "weight", "width", "height", "labeloffset"];
      var edgeDefaults = {
        minlen: 1,
        weight: 1,
        width: 0,
        height: 0,
        labeloffset: 10,
        labelpos: "r"
      };
      var edgeAttrs = ["labelpos"];
      function buildLayoutGraph(inputGraph) {
        let g = new Graph({ multigraph: true, compound: true });
        let graph = canonicalize(inputGraph.graph());
        g.setGraph(Object.assign(
          {},
          graphDefaults,
          selectNumberAttrs(graph, graphNumAttrs),
          util.pick(graph, graphAttrs)
        ));
        inputGraph.nodes().forEach((v) => {
          let node = canonicalize(inputGraph.node(v));
          const newNode = selectNumberAttrs(node, nodeNumAttrs);
          Object.keys(nodeDefaults).forEach((k) => {
            if (newNode[k] === void 0) {
              newNode[k] = nodeDefaults[k];
            }
          });
          g.setNode(v, newNode);
          g.setParent(v, inputGraph.parent(v));
        });
        inputGraph.edges().forEach((e) => {
          let edge = canonicalize(inputGraph.edge(e));
          g.setEdge(e, Object.assign(
            {},
            edgeDefaults,
            selectNumberAttrs(edge, edgeNumAttrs),
            util.pick(edge, edgeAttrs)
          ));
        });
        return g;
      }
      function makeSpaceForEdgeLabels(g) {
        let graph = g.graph();
        graph.ranksep /= 2;
        g.edges().forEach((e) => {
          let edge = g.edge(e);
          edge.minlen *= 2;
          if (edge.labelpos.toLowerCase() !== "c") {
            if (graph.rankdir === "TB" || graph.rankdir === "BT") {
              edge.width += edge.labeloffset;
            } else {
              edge.height += edge.labeloffset;
            }
          }
        });
      }
      function injectEdgeLabelProxies(g) {
        g.edges().forEach((e) => {
          let edge = g.edge(e);
          if (edge.width && edge.height) {
            let v = g.node(e.v);
            let w = g.node(e.w);
            let label = { rank: (w.rank - v.rank) / 2 + v.rank, e };
            util.addDummyNode(g, "edge-proxy", label, "_ep");
          }
        });
      }
      function assignRankMinMax(g) {
        let maxRank = 0;
        g.nodes().forEach((v) => {
          let node = g.node(v);
          if (node.borderTop) {
            node.minRank = g.node(node.borderTop).rank;
            node.maxRank = g.node(node.borderBottom).rank;
            maxRank = Math.max(maxRank, node.maxRank);
          }
        });
        g.graph().maxRank = maxRank;
      }
      function removeEdgeLabelProxies(g) {
        g.nodes().forEach((v) => {
          let node = g.node(v);
          if (node.dummy === "edge-proxy") {
            g.edge(node.e).labelRank = node.rank;
            g.removeNode(v);
          }
        });
      }
      function translateGraph(g) {
        let minX = Number.POSITIVE_INFINITY;
        let maxX = 0;
        let minY = Number.POSITIVE_INFINITY;
        let maxY = 0;
        let graphLabel = g.graph();
        let marginX = graphLabel.marginx || 0;
        let marginY = graphLabel.marginy || 0;
        function getExtremes(attrs) {
          let x = attrs.x;
          let y = attrs.y;
          let w = attrs.width;
          let h = attrs.height;
          minX = Math.min(minX, x - w / 2);
          maxX = Math.max(maxX, x + w / 2);
          minY = Math.min(minY, y - h / 2);
          maxY = Math.max(maxY, y + h / 2);
        }
        g.nodes().forEach((v) => getExtremes(g.node(v)));
        g.edges().forEach((e) => {
          let edge = g.edge(e);
          if (Object.hasOwn(edge, "x")) {
            getExtremes(edge);
          }
        });
        minX -= marginX;
        minY -= marginY;
        g.nodes().forEach((v) => {
          let node = g.node(v);
          node.x -= minX;
          node.y -= minY;
        });
        g.edges().forEach((e) => {
          let edge = g.edge(e);
          edge.points.forEach((p) => {
            p.x -= minX;
            p.y -= minY;
          });
          if (Object.hasOwn(edge, "x")) {
            edge.x -= minX;
          }
          if (Object.hasOwn(edge, "y")) {
            edge.y -= minY;
          }
        });
        graphLabel.width = maxX - minX + marginX;
        graphLabel.height = maxY - minY + marginY;
      }
      function assignNodeIntersects(g) {
        g.edges().forEach((e) => {
          let edge = g.edge(e);
          let nodeV = g.node(e.v);
          let nodeW = g.node(e.w);
          let p1, p2;
          if (!edge.points) {
            edge.points = [];
            p1 = nodeW;
            p2 = nodeV;
          } else {
            p1 = edge.points[0];
            p2 = edge.points[edge.points.length - 1];
          }
          edge.points.unshift(util.intersectRect(nodeV, p1));
          edge.points.push(util.intersectRect(nodeW, p2));
        });
      }
      function fixupEdgeLabelCoords(g) {
        g.edges().forEach((e) => {
          let edge = g.edge(e);
          if (Object.hasOwn(edge, "x")) {
            if (edge.labelpos === "l" || edge.labelpos === "r") {
              edge.width -= edge.labeloffset;
            }
            switch (edge.labelpos) {
              case "l":
                edge.x -= edge.width / 2 + edge.labeloffset;
                break;
              case "r":
                edge.x += edge.width / 2 + edge.labeloffset;
                break;
            }
          }
        });
      }
      function reversePointsForReversedEdges(g) {
        g.edges().forEach((e) => {
          let edge = g.edge(e);
          if (edge.reversed) {
            edge.points.reverse();
          }
        });
      }
      function removeBorderNodes(g) {
        g.nodes().forEach((v) => {
          if (g.children(v).length) {
            let node = g.node(v);
            let t = g.node(node.borderTop);
            let b = g.node(node.borderBottom);
            let l = g.node(node.borderLeft[node.borderLeft.length - 1]);
            let r = g.node(node.borderRight[node.borderRight.length - 1]);
            node.width = Math.abs(r.x - l.x);
            node.height = Math.abs(b.y - t.y);
            node.x = l.x + node.width / 2;
            node.y = t.y + node.height / 2;
          }
        });
        g.nodes().forEach((v) => {
          if (g.node(v).dummy === "border") {
            g.removeNode(v);
          }
        });
      }
      function removeSelfEdges(g) {
        g.edges().forEach((e) => {
          if (e.v === e.w) {
            var node = g.node(e.v);
            if (!node.selfEdges) {
              node.selfEdges = [];
            }
            node.selfEdges.push({ e, label: g.edge(e) });
            g.removeEdge(e);
          }
        });
      }
      function insertSelfEdges(g) {
        var layers = util.buildLayerMatrix(g);
        layers.forEach((layer) => {
          var orderShift = 0;
          layer.forEach((v, i) => {
            var node = g.node(v);
            node.order = i + orderShift;
            (node.selfEdges || []).forEach((selfEdge) => {
              util.addDummyNode(g, "selfedge", {
                width: selfEdge.label.width,
                height: selfEdge.label.height,
                rank: node.rank,
                order: i + ++orderShift,
                e: selfEdge.e,
                label: selfEdge.label
              }, "_se");
            });
            delete node.selfEdges;
          });
        });
      }
      function positionSelfEdges(g) {
        g.nodes().forEach((v) => {
          var node = g.node(v);
          if (node.dummy === "selfedge") {
            var selfNode = g.node(node.e.v);
            var x = selfNode.x + selfNode.width / 2;
            var y = selfNode.y;
            var dx = node.x - x;
            var dy = selfNode.height / 2;
            g.setEdge(node.e, node.label);
            g.removeNode(v);
            node.label.points = [
              { x: x + 2 * dx / 3, y: y - dy },
              { x: x + 5 * dx / 6, y: y - dy },
              { x: x + dx, y },
              { x: x + 5 * dx / 6, y: y + dy },
              { x: x + 2 * dx / 3, y: y + dy }
            ];
            node.label.x = node.x;
            node.label.y = node.y;
          }
        });
      }
      function selectNumberAttrs(obj, attrs) {
        return util.mapValues(util.pick(obj, attrs), Number);
      }
      function canonicalize(attrs) {
        var newAttrs = {};
        if (attrs) {
          Object.entries(attrs).forEach(([k, v]) => {
            if (typeof k === "string") {
              k = k.toLowerCase();
            }
            newAttrs[k] = v;
          });
        }
        return newAttrs;
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/debug.js
  var require_debug = __commonJS({
    "node_modules/@dagrejs/dagre/lib/debug.js"(exports, module) {
      var util = require_util();
      var Graph = require_graphlib().Graph;
      module.exports = {
        debugOrdering
      };
      function debugOrdering(g) {
        let layerMatrix = util.buildLayerMatrix(g);
        let h = new Graph({ compound: true, multigraph: true }).setGraph({});
        g.nodes().forEach((v) => {
          h.setNode(v, { label: v });
          h.setParent(v, "layer" + g.node(v).rank);
        });
        g.edges().forEach((e) => h.setEdge(e.v, e.w, {}, e.name));
        layerMatrix.forEach((layer, i) => {
          let layerV = "layer" + i;
          h.setNode(layerV, { rank: "same" });
          layer.reduce((u, v) => {
            h.setEdge(u, v, { style: "invis" });
            return v;
          });
        });
        return h;
      }
    }
  });

  // node_modules/@dagrejs/dagre/lib/version.js
  var require_version2 = __commonJS({
    "node_modules/@dagrejs/dagre/lib/version.js"(exports, module) {
      module.exports = "1.1.8";
    }
  });

  // node_modules/@dagrejs/dagre/index.js
  var require_dagre = __commonJS({
    "node_modules/@dagrejs/dagre/index.js"(exports, module) {
      module.exports = {
        graphlib: require_graphlib(),
        layout: require_layout(),
        debug: require_debug(),
        util: {
          time: require_util().time,
          notime: require_util().notime
        },
        version: require_version2()
      };
    }
  });

  // core/entry.ts
  var entry_exports = {};
  __export(entry_exports, {
    call: () => call,
    init: () => init,
    snapshot: () => snapshot
  });

  // core/engine/structures.ts
  var pools = [[], ["gtceu:auto_configuration_maintenance_hatch", "gtceu:auto_maintenance_hatch", "gtceu:cleaning_configuration_maintenance_hatch", "gtceu:cleaning_gravity_configuration_maintenance_hatch", "gtceu:cleaning_maintenance_hatch", "gtceu:configurable_maintenance_hatch", "gtceu:law_cleaning_gravity_configuration_maintenance_hatch", "gtceu:law_cleaning_maintenance_hatch", "gtceu:law_configuration_cleaning_maintenance_hatch", "gtceu:maintenance_hatch", "gtceu:sterile_cleaning_gravity_configuration_maintenance_hatch", "gtceu:sterile_cleaning_maintenance_hatch", "gtceu:sterile_configuration_cleaning_maintenance_hatch"], ["gtceu:ev_energy_input_hatch", "gtceu:ev_energy_input_hatch_16a", "gtceu:ev_energy_input_hatch_4a", "gtceu:ev_substation_input_hatch_64a", "gtceu:hv_energy_input_hatch", "gtceu:hv_energy_input_hatch_16a", "gtceu:hv_energy_input_hatch_4a", "gtceu:iv_energy_input_hatch", "gtceu:iv_energy_input_hatch_16a", "gtceu:iv_energy_input_hatch_4a", "gtceu:iv_substation_input_hatch_64a", "gtceu:luv_energy_input_hatch", "gtceu:luv_energy_input_hatch_16a", "gtceu:luv_energy_input_hatch_4a", "gtceu:luv_substation_input_hatch_64a", "gtceu:lv_energy_input_hatch", "gtceu:lv_energy_input_hatch_16a", "gtceu:lv_energy_input_hatch_4a", "gtceu:max_energy_input_hatch", "gtceu:max_energy_input_hatch_16a", "gtceu:max_energy_input_hatch_4a", "gtceu:max_substation_input_hatch_64a", "gtceu:mv_energy_input_hatch", "gtceu:mv_energy_input_hatch_16a", "gtceu:mv_energy_input_hatch_4a", "gtceu:opv_energy_input_hatch", "gtceu:opv_energy_input_hatch_16a", "gtceu:opv_energy_input_hatch_4a", "gtceu:opv_substation_input_hatch_64a", "gtceu:uev_energy_input_hatch", "gtceu:uev_energy_input_hatch_16a", "gtceu:uev_energy_input_hatch_4a", "gtceu:uev_substation_input_hatch_64a", "gtceu:uhv_energy_input_hatch", "gtceu:uhv_energy_input_hatch_16a", "gtceu:uhv_energy_input_hatch_4a", "gtceu:uhv_substation_input_hatch_64a", "gtceu:uiv_energy_input_hatch", "gtceu:uiv_energy_input_hatch_16a", "gtceu:uiv_energy_input_hatch_4a", "gtceu:uiv_substation_input_hatch_64a", "gtceu:ulv_energy_input_hatch", "gtceu:uv_energy_input_hatch", "gtceu:uv_energy_input_hatch_16a", "gtceu:uv_energy_input_hatch_4a", "gtceu:uv_substation_input_hatch_64a", "gtceu:uxv_energy_input_hatch", "gtceu:uxv_energy_input_hatch_16a", "gtceu:uxv_energy_input_hatch_4a", "gtceu:uxv_substation_input_hatch_64a", "gtceu:zpm_energy_input_hatch", "gtceu:zpm_energy_input_hatch_16a", "gtceu:zpm_energy_input_hatch_4a", "gtceu:zpm_substation_input_hatch_64a", "gtmthings:ev_16a_wireless_energy_input_hatch", "gtmthings:ev_2a_wireless_energy_input_hatch", "gtmthings:ev_4a_wireless_energy_input_hatch", "gtmthings:ev_64a_wireless_energy_input_hatch", "gtmthings:hv_16a_wireless_energy_input_hatch", "gtmthings:hv_2a_wireless_energy_input_hatch", "gtmthings:hv_4a_wireless_energy_input_hatch", "gtmthings:iv_16a_wireless_energy_input_hatch", "gtmthings:iv_2a_wireless_energy_input_hatch", "gtmthings:iv_4a_wireless_energy_input_hatch", "gtmthings:iv_64a_wireless_energy_input_hatch", "gtmthings:luv_16a_wireless_energy_input_hatch", "gtmthings:luv_2a_wireless_energy_input_hatch", "gtmthings:luv_4a_wireless_energy_input_hatch", "gtmthings:luv_64a_wireless_energy_input_hatch", "gtmthings:lv_16a_wireless_energy_input_hatch", "gtmthings:lv_2a_wireless_energy_input_hatch", "gtmthings:lv_4a_wireless_energy_input_hatch", "gtmthings:max_16a_wireless_energy_input_hatch", "gtmthings:max_2a_wireless_energy_input_hatch", "gtmthings:max_4a_wireless_energy_input_hatch", "gtmthings:max_64a_wireless_energy_input_hatch", "gtmthings:mv_16a_wireless_energy_input_hatch", "gtmthings:mv_2a_wireless_energy_input_hatch", "gtmthings:mv_4a_wireless_energy_input_hatch", "gtmthings:opv_16a_wireless_energy_input_hatch", "gtmthings:opv_2a_wireless_energy_input_hatch", "gtmthings:opv_4a_wireless_energy_input_hatch", "gtmthings:opv_64a_wireless_energy_input_hatch", "gtmthings:uev_16a_wireless_energy_input_hatch", "gtmthings:uev_2a_wireless_energy_input_hatch", "gtmthings:uev_4a_wireless_energy_input_hatch", "gtmthings:uev_64a_wireless_energy_input_hatch", "gtmthings:uhv_16a_wireless_energy_input_hatch", "gtmthings:uhv_2a_wireless_energy_input_hatch", "gtmthings:uhv_4a_wireless_energy_input_hatch", "gtmthings:uhv_64a_wireless_energy_input_hatch", "gtmthings:uiv_16a_wireless_energy_input_hatch", "gtmthings:uiv_2a_wireless_energy_input_hatch", "gtmthings:uiv_4a_wireless_energy_input_hatch", "gtmthings:uiv_64a_wireless_energy_input_hatch", "gtmthings:uv_16a_wireless_energy_input_hatch", "gtmthings:uv_2a_wireless_energy_input_hatch", "gtmthings:uv_4a_wireless_energy_input_hatch", "gtmthings:uv_64a_wireless_energy_input_hatch", "gtmthings:uxv_16a_wireless_energy_input_hatch", "gtmthings:uxv_2a_wireless_energy_input_hatch", "gtmthings:uxv_4a_wireless_energy_input_hatch", "gtmthings:uxv_64a_wireless_energy_input_hatch", "gtmthings:zpm_16a_wireless_energy_input_hatch", "gtmthings:zpm_2a_wireless_energy_input_hatch", "gtmthings:zpm_4a_wireless_energy_input_hatch", "gtmthings:zpm_64a_wireless_energy_input_hatch"], ["gtceu:ev_energy_input_hatch", "gtceu:ev_energy_input_hatch_16a", "gtceu:ev_energy_input_hatch_4a", "gtceu:hv_energy_input_hatch", "gtceu:hv_energy_input_hatch_16a", "gtceu:hv_energy_input_hatch_4a", "gtceu:iv_energy_input_hatch", "gtceu:iv_energy_input_hatch_16a", "gtceu:iv_energy_input_hatch_4a", "gtceu:luv_energy_input_hatch", "gtceu:luv_energy_input_hatch_16a", "gtceu:luv_energy_input_hatch_4a", "gtceu:lv_energy_input_hatch", "gtceu:lv_energy_input_hatch_16a", "gtceu:lv_energy_input_hatch_4a", "gtceu:max_energy_input_hatch", "gtceu:max_energy_input_hatch_16a", "gtceu:max_energy_input_hatch_4a", "gtceu:mv_energy_input_hatch", "gtceu:mv_energy_input_hatch_16a", "gtceu:mv_energy_input_hatch_4a", "gtceu:opv_energy_input_hatch", "gtceu:opv_energy_input_hatch_16a", "gtceu:opv_energy_input_hatch_4a", "gtceu:uev_energy_input_hatch", "gtceu:uev_energy_input_hatch_16a", "gtceu:uev_energy_input_hatch_4a", "gtceu:uhv_energy_input_hatch", "gtceu:uhv_energy_input_hatch_16a", "gtceu:uhv_energy_input_hatch_4a", "gtceu:uiv_energy_input_hatch", "gtceu:uiv_energy_input_hatch_16a", "gtceu:uiv_energy_input_hatch_4a", "gtceu:ulv_energy_input_hatch", "gtceu:uv_energy_input_hatch", "gtceu:uv_energy_input_hatch_16a", "gtceu:uv_energy_input_hatch_4a", "gtceu:uxv_energy_input_hatch", "gtceu:uxv_energy_input_hatch_16a", "gtceu:uxv_energy_input_hatch_4a", "gtceu:zpm_energy_input_hatch", "gtceu:zpm_energy_input_hatch_16a", "gtceu:zpm_energy_input_hatch_4a", "gtmthings:ev_16a_wireless_energy_input_hatch", "gtmthings:ev_2a_wireless_energy_input_hatch", "gtmthings:ev_4a_wireless_energy_input_hatch", "gtmthings:ev_64a_wireless_energy_input_hatch", "gtmthings:hv_16a_wireless_energy_input_hatch", "gtmthings:hv_2a_wireless_energy_input_hatch", "gtmthings:hv_4a_wireless_energy_input_hatch", "gtmthings:iv_16a_wireless_energy_input_hatch", "gtmthings:iv_2a_wireless_energy_input_hatch", "gtmthings:iv_4a_wireless_energy_input_hatch", "gtmthings:iv_64a_wireless_energy_input_hatch", "gtmthings:luv_16a_wireless_energy_input_hatch", "gtmthings:luv_2a_wireless_energy_input_hatch", "gtmthings:luv_4a_wireless_energy_input_hatch", "gtmthings:luv_64a_wireless_energy_input_hatch", "gtmthings:lv_16a_wireless_energy_input_hatch", "gtmthings:lv_2a_wireless_energy_input_hatch", "gtmthings:lv_4a_wireless_energy_input_hatch", "gtmthings:max_16a_wireless_energy_input_hatch", "gtmthings:max_2a_wireless_energy_input_hatch", "gtmthings:max_4a_wireless_energy_input_hatch", "gtmthings:max_64a_wireless_energy_input_hatch", "gtmthings:mv_16a_wireless_energy_input_hatch", "gtmthings:mv_2a_wireless_energy_input_hatch", "gtmthings:mv_4a_wireless_energy_input_hatch", "gtmthings:opv_16a_wireless_energy_input_hatch", "gtmthings:opv_2a_wireless_energy_input_hatch", "gtmthings:opv_4a_wireless_energy_input_hatch", "gtmthings:opv_64a_wireless_energy_input_hatch", "gtmthings:uev_16a_wireless_energy_input_hatch", "gtmthings:uev_2a_wireless_energy_input_hatch", "gtmthings:uev_4a_wireless_energy_input_hatch", "gtmthings:uev_64a_wireless_energy_input_hatch", "gtmthings:uhv_16a_wireless_energy_input_hatch", "gtmthings:uhv_2a_wireless_energy_input_hatch", "gtmthings:uhv_4a_wireless_energy_input_hatch", "gtmthings:uhv_64a_wireless_energy_input_hatch", "gtmthings:uiv_16a_wireless_energy_input_hatch", "gtmthings:uiv_2a_wireless_energy_input_hatch", "gtmthings:uiv_4a_wireless_energy_input_hatch", "gtmthings:uiv_64a_wireless_energy_input_hatch", "gtmthings:uv_16a_wireless_energy_input_hatch", "gtmthings:uv_2a_wireless_energy_input_hatch", "gtmthings:uv_4a_wireless_energy_input_hatch", "gtmthings:uv_64a_wireless_energy_input_hatch", "gtmthings:uxv_16a_wireless_energy_input_hatch", "gtmthings:uxv_2a_wireless_energy_input_hatch", "gtmthings:uxv_4a_wireless_energy_input_hatch", "gtmthings:uxv_64a_wireless_energy_input_hatch", "gtmthings:zpm_16a_wireless_energy_input_hatch", "gtmthings:zpm_2a_wireless_energy_input_hatch", "gtmthings:zpm_4a_wireless_energy_input_hatch", "gtmthings:zpm_64a_wireless_energy_input_hatch"], ["gtceu:iv_1024a_laser_target_hatch", "gtceu:iv_1048576a_laser_target_hatch", "gtceu:iv_16384a_laser_target_hatch", "gtceu:iv_16777216a_laser_target_hatch", "gtceu:iv_256a_laser_target_hatch", "gtceu:iv_262144a_laser_target_hatch", "gtceu:iv_4096a_laser_target_hatch", "gtceu:iv_4194304a_laser_target_hatch", "gtceu:iv_65536a_laser_target_hatch", "gtceu:iv_67108864a_laser_target_hatch", "gtceu:luv_1024a_laser_target_hatch", "gtceu:luv_1048576a_laser_target_hatch", "gtceu:luv_16384a_laser_target_hatch", "gtceu:luv_16777216a_laser_target_hatch", "gtceu:luv_256a_laser_target_hatch", "gtceu:luv_262144a_laser_target_hatch", "gtceu:luv_4096a_laser_target_hatch", "gtceu:luv_4194304a_laser_target_hatch", "gtceu:luv_65536a_laser_target_hatch", "gtceu:luv_67108864a_laser_target_hatch", "gtceu:max_1024a_laser_target_hatch", "gtceu:max_1048576a_laser_target_hatch", "gtceu:max_16384a_laser_target_hatch", "gtceu:max_16777216a_laser_target_hatch", "gtceu:max_256a_laser_target_hatch", "gtceu:max_262144a_laser_target_hatch", "gtceu:max_4096a_laser_target_hatch", "gtceu:max_4194304a_laser_target_hatch", "gtceu:max_65536a_laser_target_hatch", "gtceu:max_67108864a_laser_target_hatch", "gtceu:opv_1024a_laser_target_hatch", "gtceu:opv_1048576a_laser_target_hatch", "gtceu:opv_16384a_laser_target_hatch", "gtceu:opv_16777216a_laser_target_hatch", "gtceu:opv_256a_laser_target_hatch", "gtceu:opv_262144a_laser_target_hatch", "gtceu:opv_4096a_laser_target_hatch", "gtceu:opv_4194304a_laser_target_hatch", "gtceu:opv_65536a_laser_target_hatch", "gtceu:opv_67108864a_laser_target_hatch", "gtceu:uev_1024a_laser_target_hatch", "gtceu:uev_1048576a_laser_target_hatch", "gtceu:uev_16384a_laser_target_hatch", "gtceu:uev_16777216a_laser_target_hatch", "gtceu:uev_256a_laser_target_hatch", "gtceu:uev_262144a_laser_target_hatch", "gtceu:uev_4096a_laser_target_hatch", "gtceu:uev_4194304a_laser_target_hatch", "gtceu:uev_65536a_laser_target_hatch", "gtceu:uev_67108864a_laser_target_hatch", "gtceu:uhv_1024a_laser_target_hatch", "gtceu:uhv_1048576a_laser_target_hatch", "gtceu:uhv_16384a_laser_target_hatch", "gtceu:uhv_16777216a_laser_target_hatch", "gtceu:uhv_256a_laser_target_hatch", "gtceu:uhv_262144a_laser_target_hatch", "gtceu:uhv_4096a_laser_target_hatch", "gtceu:uhv_4194304a_laser_target_hatch", "gtceu:uhv_65536a_laser_target_hatch", "gtceu:uhv_67108864a_laser_target_hatch", "gtceu:uiv_1024a_laser_target_hatch", "gtceu:uiv_1048576a_laser_target_hatch", "gtceu:uiv_16384a_laser_target_hatch", "gtceu:uiv_16777216a_laser_target_hatch", "gtceu:uiv_256a_laser_target_hatch", "gtceu:uiv_262144a_laser_target_hatch", "gtceu:uiv_4096a_laser_target_hatch", "gtceu:uiv_4194304a_laser_target_hatch", "gtceu:uiv_65536a_laser_target_hatch", "gtceu:uiv_67108864a_laser_target_hatch", "gtceu:uv_1024a_laser_target_hatch", "gtceu:uv_1048576a_laser_target_hatch", "gtceu:uv_16384a_laser_target_hatch", "gtceu:uv_16777216a_laser_target_hatch", "gtceu:uv_256a_laser_target_hatch", "gtceu:uv_262144a_laser_target_hatch", "gtceu:uv_4096a_laser_target_hatch", "gtceu:uv_4194304a_laser_target_hatch", "gtceu:uv_65536a_laser_target_hatch", "gtceu:uv_67108864a_laser_target_hatch", "gtceu:uxv_1024a_laser_target_hatch", "gtceu:uxv_1048576a_laser_target_hatch", "gtceu:uxv_16384a_laser_target_hatch", "gtceu:uxv_16777216a_laser_target_hatch", "gtceu:uxv_256a_laser_target_hatch", "gtceu:uxv_262144a_laser_target_hatch", "gtceu:uxv_4096a_laser_target_hatch", "gtceu:uxv_4194304a_laser_target_hatch", "gtceu:uxv_65536a_laser_target_hatch", "gtceu:uxv_67108864a_laser_target_hatch", "gtceu:zpm_1024a_laser_target_hatch", "gtceu:zpm_1048576a_laser_target_hatch", "gtceu:zpm_16384a_laser_target_hatch", "gtceu:zpm_16777216a_laser_target_hatch", "gtceu:zpm_256a_laser_target_hatch", "gtceu:zpm_262144a_laser_target_hatch", "gtceu:zpm_4096a_laser_target_hatch", "gtceu:zpm_4194304a_laser_target_hatch", "gtceu:zpm_65536a_laser_target_hatch", "gtceu:zpm_67108864a_laser_target_hatch", "gtmthings:iv_1024a_wireless_laser_target_hatch", "gtmthings:iv_1048576a_wireless_laser_target_hatch", "gtmthings:iv_16384a_wireless_laser_target_hatch", "gtmthings:iv_16777216a_wireless_laser_target_hatch", "gtmthings:iv_256a_wireless_laser_target_hatch", "gtmthings:iv_262144a_wireless_laser_target_hatch", "gtmthings:iv_4096a_wireless_laser_target_hatch", "gtmthings:iv_4194304a_wireless_laser_target_hatch", "gtmthings:iv_65536a_wireless_laser_target_hatch", "gtmthings:iv_67108864a_wireless_laser_target_hatch", "gtmthings:luv_1024a_wireless_laser_target_hatch", "gtmthings:luv_1048576a_wireless_laser_target_hatch", "gtmthings:luv_16384a_wireless_laser_target_hatch", "gtmthings:luv_16777216a_wireless_laser_target_hatch", "gtmthings:luv_256a_wireless_laser_target_hatch", "gtmthings:luv_262144a_wireless_laser_target_hatch", "gtmthings:luv_4096a_wireless_laser_target_hatch", "gtmthings:luv_4194304a_wireless_laser_target_hatch", "gtmthings:luv_65536a_wireless_laser_target_hatch", "gtmthings:luv_67108864a_wireless_laser_target_hatch", "gtmthings:max_1024a_wireless_laser_target_hatch", "gtmthings:max_1048576a_wireless_laser_target_hatch", "gtmthings:max_16384a_wireless_laser_target_hatch", "gtmthings:max_16777216a_wireless_laser_target_hatch", "gtmthings:max_256a_wireless_laser_target_hatch", "gtmthings:max_262144a_wireless_laser_target_hatch", "gtmthings:max_4096a_wireless_laser_target_hatch", "gtmthings:max_4194304a_wireless_laser_target_hatch", "gtmthings:max_65536a_wireless_laser_target_hatch", "gtmthings:max_67108864a_wireless_laser_target_hatch", "gtmthings:opv_1024a_wireless_laser_target_hatch", "gtmthings:opv_1048576a_wireless_laser_target_hatch", "gtmthings:opv_16384a_wireless_laser_target_hatch", "gtmthings:opv_16777216a_wireless_laser_target_hatch", "gtmthings:opv_256a_wireless_laser_target_hatch", "gtmthings:opv_262144a_wireless_laser_target_hatch", "gtmthings:opv_4096a_wireless_laser_target_hatch", "gtmthings:opv_4194304a_wireless_laser_target_hatch", "gtmthings:opv_65536a_wireless_laser_target_hatch", "gtmthings:opv_67108864a_wireless_laser_target_hatch", "gtmthings:uev_1024a_wireless_laser_target_hatch", "gtmthings:uev_1048576a_wireless_laser_target_hatch", "gtmthings:uev_16384a_wireless_laser_target_hatch", "gtmthings:uev_16777216a_wireless_laser_target_hatch", "gtmthings:uev_256a_wireless_laser_target_hatch", "gtmthings:uev_262144a_wireless_laser_target_hatch", "gtmthings:uev_4096a_wireless_laser_target_hatch", "gtmthings:uev_4194304a_wireless_laser_target_hatch", "gtmthings:uev_65536a_wireless_laser_target_hatch", "gtmthings:uev_67108864a_wireless_laser_target_hatch", "gtmthings:uhv_1024a_wireless_laser_target_hatch", "gtmthings:uhv_1048576a_wireless_laser_target_hatch", "gtmthings:uhv_16384a_wireless_laser_target_hatch", "gtmthings:uhv_16777216a_wireless_laser_target_hatch", "gtmthings:uhv_256a_wireless_laser_target_hatch", "gtmthings:uhv_262144a_wireless_laser_target_hatch", "gtmthings:uhv_4096a_wireless_laser_target_hatch", "gtmthings:uhv_4194304a_wireless_laser_target_hatch", "gtmthings:uhv_65536a_wireless_laser_target_hatch", "gtmthings:uhv_67108864a_wireless_laser_target_hatch", "gtmthings:uiv_1024a_wireless_laser_target_hatch", "gtmthings:uiv_1048576a_wireless_laser_target_hatch", "gtmthings:uiv_16384a_wireless_laser_target_hatch", "gtmthings:uiv_16777216a_wireless_laser_target_hatch", "gtmthings:uiv_256a_wireless_laser_target_hatch", "gtmthings:uiv_262144a_wireless_laser_target_hatch", "gtmthings:uiv_4096a_wireless_laser_target_hatch", "gtmthings:uiv_4194304a_wireless_laser_target_hatch", "gtmthings:uiv_65536a_wireless_laser_target_hatch", "gtmthings:uiv_67108864a_wireless_laser_target_hatch", "gtmthings:uv_1024a_wireless_laser_target_hatch", "gtmthings:uv_1048576a_wireless_laser_target_hatch", "gtmthings:uv_16384a_wireless_laser_target_hatch", "gtmthings:uv_16777216a_wireless_laser_target_hatch", "gtmthings:uv_256a_wireless_laser_target_hatch", "gtmthings:uv_262144a_wireless_laser_target_hatch", "gtmthings:uv_4096a_wireless_laser_target_hatch", "gtmthings:uv_4194304a_wireless_laser_target_hatch", "gtmthings:uv_65536a_wireless_laser_target_hatch", "gtmthings:uv_67108864a_wireless_laser_target_hatch", "gtmthings:uxv_1024a_wireless_laser_target_hatch", "gtmthings:uxv_1048576a_wireless_laser_target_hatch", "gtmthings:uxv_16384a_wireless_laser_target_hatch", "gtmthings:uxv_16777216a_wireless_laser_target_hatch", "gtmthings:uxv_256a_wireless_laser_target_hatch", "gtmthings:uxv_262144a_wireless_laser_target_hatch", "gtmthings:uxv_4096a_wireless_laser_target_hatch", "gtmthings:uxv_4194304a_wireless_laser_target_hatch", "gtmthings:uxv_65536a_wireless_laser_target_hatch", "gtmthings:uxv_67108864a_wireless_laser_target_hatch", "gtmthings:zpm_1024a_wireless_laser_target_hatch", "gtmthings:zpm_1048576a_wireless_laser_target_hatch", "gtmthings:zpm_16384a_wireless_laser_target_hatch", "gtmthings:zpm_16777216a_wireless_laser_target_hatch", "gtmthings:zpm_256a_wireless_laser_target_hatch", "gtmthings:zpm_262144a_wireless_laser_target_hatch", "gtmthings:zpm_4096a_wireless_laser_target_hatch", "gtmthings:zpm_4194304a_wireless_laser_target_hatch", "gtmthings:zpm_65536a_wireless_laser_target_hatch", "gtmthings:zpm_67108864a_wireless_laser_target_hatch"], ["gtceu:iv_parallel_hatch", "gtceu:luv_parallel_hatch", "gtceu:max_parallel_hatch", "gtceu:opv_parallel_hatch", "gtceu:uev_parallel_hatch", "gtceu:uhv_parallel_hatch", "gtceu:uiv_parallel_hatch", "gtceu:uv_parallel_hatch", "gtceu:uxv_parallel_hatch", "gtceu:zpm_parallel_hatch", "gtladditions:super_parallel_hatch"], ["gtceu:luv_1024a_laser_target_hatch", "gtceu:luv_1048576a_laser_target_hatch", "gtceu:luv_16384a_laser_target_hatch", "gtceu:luv_16777216a_laser_target_hatch", "gtceu:luv_256a_laser_target_hatch", "gtceu:luv_262144a_laser_target_hatch", "gtceu:luv_4096a_laser_target_hatch", "gtceu:luv_4194304a_laser_target_hatch", "gtceu:luv_65536a_laser_target_hatch", "gtceu:luv_67108864a_laser_target_hatch", "gtceu:max_1024a_laser_target_hatch", "gtceu:max_1048576a_laser_target_hatch", "gtceu:max_16384a_laser_target_hatch", "gtceu:max_16777216a_laser_target_hatch", "gtceu:max_256a_laser_target_hatch", "gtceu:max_262144a_laser_target_hatch", "gtceu:max_4096a_laser_target_hatch", "gtceu:max_4194304a_laser_target_hatch", "gtceu:max_65536a_laser_target_hatch", "gtceu:max_67108864a_laser_target_hatch", "gtceu:opv_1024a_laser_target_hatch", "gtceu:opv_1048576a_laser_target_hatch", "gtceu:opv_16384a_laser_target_hatch", "gtceu:opv_16777216a_laser_target_hatch", "gtceu:opv_256a_laser_target_hatch", "gtceu:opv_262144a_laser_target_hatch", "gtceu:opv_4096a_laser_target_hatch", "gtceu:opv_4194304a_laser_target_hatch", "gtceu:opv_65536a_laser_target_hatch", "gtceu:opv_67108864a_laser_target_hatch", "gtceu:uev_1024a_laser_target_hatch", "gtceu:uev_1048576a_laser_target_hatch", "gtceu:uev_16384a_laser_target_hatch", "gtceu:uev_16777216a_laser_target_hatch", "gtceu:uev_256a_laser_target_hatch", "gtceu:uev_262144a_laser_target_hatch", "gtceu:uev_4096a_laser_target_hatch", "gtceu:uev_4194304a_laser_target_hatch", "gtceu:uev_65536a_laser_target_hatch", "gtceu:uev_67108864a_laser_target_hatch", "gtceu:uhv_1024a_laser_target_hatch", "gtceu:uhv_1048576a_laser_target_hatch", "gtceu:uhv_16384a_laser_target_hatch", "gtceu:uhv_16777216a_laser_target_hatch", "gtceu:uhv_256a_laser_target_hatch", "gtceu:uhv_262144a_laser_target_hatch", "gtceu:uhv_4096a_laser_target_hatch", "gtceu:uhv_4194304a_laser_target_hatch", "gtceu:uhv_65536a_laser_target_hatch", "gtceu:uhv_67108864a_laser_target_hatch", "gtceu:uiv_1024a_laser_target_hatch", "gtceu:uiv_1048576a_laser_target_hatch", "gtceu:uiv_16384a_laser_target_hatch", "gtceu:uiv_16777216a_laser_target_hatch", "gtceu:uiv_256a_laser_target_hatch", "gtceu:uiv_262144a_laser_target_hatch", "gtceu:uiv_4096a_laser_target_hatch", "gtceu:uiv_4194304a_laser_target_hatch", "gtceu:uiv_65536a_laser_target_hatch", "gtceu:uiv_67108864a_laser_target_hatch", "gtceu:uv_1024a_laser_target_hatch", "gtceu:uv_1048576a_laser_target_hatch", "gtceu:uv_16384a_laser_target_hatch", "gtceu:uv_16777216a_laser_target_hatch", "gtceu:uv_256a_laser_target_hatch", "gtceu:uv_262144a_laser_target_hatch", "gtceu:uv_4096a_laser_target_hatch", "gtceu:uv_4194304a_laser_target_hatch", "gtceu:uv_65536a_laser_target_hatch", "gtceu:uv_67108864a_laser_target_hatch", "gtceu:uxv_1024a_laser_target_hatch", "gtceu:uxv_1048576a_laser_target_hatch", "gtceu:uxv_16384a_laser_target_hatch", "gtceu:uxv_16777216a_laser_target_hatch", "gtceu:uxv_256a_laser_target_hatch", "gtceu:uxv_262144a_laser_target_hatch", "gtceu:uxv_4096a_laser_target_hatch", "gtceu:uxv_4194304a_laser_target_hatch", "gtceu:uxv_65536a_laser_target_hatch", "gtceu:uxv_67108864a_laser_target_hatch", "gtceu:zpm_1024a_laser_target_hatch", "gtceu:zpm_1048576a_laser_target_hatch", "gtceu:zpm_16384a_laser_target_hatch", "gtceu:zpm_16777216a_laser_target_hatch", "gtceu:zpm_256a_laser_target_hatch", "gtceu:zpm_262144a_laser_target_hatch", "gtceu:zpm_4096a_laser_target_hatch", "gtceu:zpm_4194304a_laser_target_hatch", "gtceu:zpm_65536a_laser_target_hatch", "gtceu:zpm_67108864a_laser_target_hatch", "gtmthings:luv_1024a_wireless_laser_target_hatch", "gtmthings:luv_1048576a_wireless_laser_target_hatch", "gtmthings:luv_16384a_wireless_laser_target_hatch", "gtmthings:luv_16777216a_wireless_laser_target_hatch", "gtmthings:luv_256a_wireless_laser_target_hatch", "gtmthings:luv_262144a_wireless_laser_target_hatch", "gtmthings:luv_4096a_wireless_laser_target_hatch", "gtmthings:luv_4194304a_wireless_laser_target_hatch", "gtmthings:luv_65536a_wireless_laser_target_hatch", "gtmthings:luv_67108864a_wireless_laser_target_hatch", "gtmthings:max_1024a_wireless_laser_target_hatch", "gtmthings:max_1048576a_wireless_laser_target_hatch", "gtmthings:max_16384a_wireless_laser_target_hatch", "gtmthings:max_16777216a_wireless_laser_target_hatch", "gtmthings:max_256a_wireless_laser_target_hatch", "gtmthings:max_262144a_wireless_laser_target_hatch", "gtmthings:max_4096a_wireless_laser_target_hatch", "gtmthings:max_4194304a_wireless_laser_target_hatch", "gtmthings:max_65536a_wireless_laser_target_hatch", "gtmthings:max_67108864a_wireless_laser_target_hatch", "gtmthings:opv_1024a_wireless_laser_target_hatch", "gtmthings:opv_1048576a_wireless_laser_target_hatch", "gtmthings:opv_16384a_wireless_laser_target_hatch", "gtmthings:opv_16777216a_wireless_laser_target_hatch", "gtmthings:opv_256a_wireless_laser_target_hatch", "gtmthings:opv_262144a_wireless_laser_target_hatch", "gtmthings:opv_4096a_wireless_laser_target_hatch", "gtmthings:opv_4194304a_wireless_laser_target_hatch", "gtmthings:opv_65536a_wireless_laser_target_hatch", "gtmthings:opv_67108864a_wireless_laser_target_hatch", "gtmthings:uev_1024a_wireless_laser_target_hatch", "gtmthings:uev_1048576a_wireless_laser_target_hatch", "gtmthings:uev_16384a_wireless_laser_target_hatch", "gtmthings:uev_16777216a_wireless_laser_target_hatch", "gtmthings:uev_256a_wireless_laser_target_hatch", "gtmthings:uev_262144a_wireless_laser_target_hatch", "gtmthings:uev_4096a_wireless_laser_target_hatch", "gtmthings:uev_4194304a_wireless_laser_target_hatch", "gtmthings:uev_65536a_wireless_laser_target_hatch", "gtmthings:uev_67108864a_wireless_laser_target_hatch", "gtmthings:uhv_1024a_wireless_laser_target_hatch", "gtmthings:uhv_1048576a_wireless_laser_target_hatch", "gtmthings:uhv_16384a_wireless_laser_target_hatch", "gtmthings:uhv_16777216a_wireless_laser_target_hatch", "gtmthings:uhv_256a_wireless_laser_target_hatch", "gtmthings:uhv_262144a_wireless_laser_target_hatch", "gtmthings:uhv_4096a_wireless_laser_target_hatch", "gtmthings:uhv_4194304a_wireless_laser_target_hatch", "gtmthings:uhv_65536a_wireless_laser_target_hatch", "gtmthings:uhv_67108864a_wireless_laser_target_hatch", "gtmthings:uiv_1024a_wireless_laser_target_hatch", "gtmthings:uiv_1048576a_wireless_laser_target_hatch", "gtmthings:uiv_16384a_wireless_laser_target_hatch", "gtmthings:uiv_16777216a_wireless_laser_target_hatch", "gtmthings:uiv_256a_wireless_laser_target_hatch", "gtmthings:uiv_262144a_wireless_laser_target_hatch", "gtmthings:uiv_4096a_wireless_laser_target_hatch", "gtmthings:uiv_4194304a_wireless_laser_target_hatch", "gtmthings:uiv_65536a_wireless_laser_target_hatch", "gtmthings:uiv_67108864a_wireless_laser_target_hatch", "gtmthings:uv_1024a_wireless_laser_target_hatch", "gtmthings:uv_1048576a_wireless_laser_target_hatch", "gtmthings:uv_16384a_wireless_laser_target_hatch", "gtmthings:uv_16777216a_wireless_laser_target_hatch", "gtmthings:uv_256a_wireless_laser_target_hatch", "gtmthings:uv_262144a_wireless_laser_target_hatch", "gtmthings:uv_4096a_wireless_laser_target_hatch", "gtmthings:uv_4194304a_wireless_laser_target_hatch", "gtmthings:uv_65536a_wireless_laser_target_hatch", "gtmthings:uv_67108864a_wireless_laser_target_hatch", "gtmthings:uxv_1024a_wireless_laser_target_hatch", "gtmthings:uxv_1048576a_wireless_laser_target_hatch", "gtmthings:uxv_16384a_wireless_laser_target_hatch", "gtmthings:uxv_16777216a_wireless_laser_target_hatch", "gtmthings:uxv_256a_wireless_laser_target_hatch", "gtmthings:uxv_262144a_wireless_laser_target_hatch", "gtmthings:uxv_4096a_wireless_laser_target_hatch", "gtmthings:uxv_4194304a_wireless_laser_target_hatch", "gtmthings:uxv_65536a_wireless_laser_target_hatch", "gtmthings:uxv_67108864a_wireless_laser_target_hatch", "gtmthings:zpm_1024a_wireless_laser_target_hatch", "gtmthings:zpm_1048576a_wireless_laser_target_hatch", "gtmthings:zpm_16384a_wireless_laser_target_hatch", "gtmthings:zpm_16777216a_wireless_laser_target_hatch", "gtmthings:zpm_256a_wireless_laser_target_hatch", "gtmthings:zpm_262144a_wireless_laser_target_hatch", "gtmthings:zpm_4096a_wireless_laser_target_hatch", "gtmthings:zpm_4194304a_wireless_laser_target_hatch", "gtmthings:zpm_65536a_wireless_laser_target_hatch", "gtmthings:zpm_67108864a_wireless_laser_target_hatch"], ["gtceu:luv_energy_input_hatch", "gtceu:luv_energy_input_hatch_16a", "gtceu:luv_energy_input_hatch_4a", "gtceu:max_energy_input_hatch", "gtceu:max_energy_input_hatch_16a", "gtceu:max_energy_input_hatch_4a", "gtceu:opv_energy_input_hatch", "gtceu:opv_energy_input_hatch_16a", "gtceu:opv_energy_input_hatch_4a", "gtceu:uev_energy_input_hatch", "gtceu:uev_energy_input_hatch_16a", "gtceu:uev_energy_input_hatch_4a", "gtceu:uhv_energy_input_hatch", "gtceu:uhv_energy_input_hatch_16a", "gtceu:uhv_energy_input_hatch_4a", "gtceu:uiv_energy_input_hatch", "gtceu:uiv_energy_input_hatch_16a", "gtceu:uiv_energy_input_hatch_4a", "gtceu:uv_energy_input_hatch", "gtceu:uv_energy_input_hatch_16a", "gtceu:uv_energy_input_hatch_4a", "gtceu:uxv_energy_input_hatch", "gtceu:uxv_energy_input_hatch_16a", "gtceu:uxv_energy_input_hatch_4a", "gtceu:zpm_energy_input_hatch", "gtceu:zpm_energy_input_hatch_16a", "gtceu:zpm_energy_input_hatch_4a", "gtmthings:luv_16a_wireless_energy_input_hatch", "gtmthings:luv_2a_wireless_energy_input_hatch", "gtmthings:luv_4a_wireless_energy_input_hatch", "gtmthings:luv_64a_wireless_energy_input_hatch", "gtmthings:max_16a_wireless_energy_input_hatch", "gtmthings:max_2a_wireless_energy_input_hatch", "gtmthings:max_4a_wireless_energy_input_hatch", "gtmthings:max_64a_wireless_energy_input_hatch", "gtmthings:opv_16a_wireless_energy_input_hatch", "gtmthings:opv_2a_wireless_energy_input_hatch", "gtmthings:opv_4a_wireless_energy_input_hatch", "gtmthings:opv_64a_wireless_energy_input_hatch", "gtmthings:uev_16a_wireless_energy_input_hatch", "gtmthings:uev_2a_wireless_energy_input_hatch", "gtmthings:uev_4a_wireless_energy_input_hatch", "gtmthings:uev_64a_wireless_energy_input_hatch", "gtmthings:uhv_16a_wireless_energy_input_hatch", "gtmthings:uhv_2a_wireless_energy_input_hatch", "gtmthings:uhv_4a_wireless_energy_input_hatch", "gtmthings:uhv_64a_wireless_energy_input_hatch", "gtmthings:uiv_16a_wireless_energy_input_hatch", "gtmthings:uiv_2a_wireless_energy_input_hatch", "gtmthings:uiv_4a_wireless_energy_input_hatch", "gtmthings:uiv_64a_wireless_energy_input_hatch", "gtmthings:uv_16a_wireless_energy_input_hatch", "gtmthings:uv_2a_wireless_energy_input_hatch", "gtmthings:uv_4a_wireless_energy_input_hatch", "gtmthings:uv_64a_wireless_energy_input_hatch", "gtmthings:uxv_16a_wireless_energy_input_hatch", "gtmthings:uxv_2a_wireless_energy_input_hatch", "gtmthings:uxv_4a_wireless_energy_input_hatch", "gtmthings:uxv_64a_wireless_energy_input_hatch", "gtmthings:zpm_16a_wireless_energy_input_hatch", "gtmthings:zpm_2a_wireless_energy_input_hatch", "gtmthings:zpm_4a_wireless_energy_input_hatch", "gtmthings:zpm_64a_wireless_energy_input_hatch"], ["gtceu:luv_energy_input_hatch", "gtceu:luv_energy_input_hatch_16a", "gtceu:luv_energy_input_hatch_4a", "gtceu:uv_energy_input_hatch", "gtceu:uv_energy_input_hatch_16a", "gtceu:uv_energy_input_hatch_4a", "gtceu:zpm_energy_input_hatch", "gtceu:zpm_energy_input_hatch_16a", "gtceu:zpm_energy_input_hatch_4a", "gtmthings:luv_16a_wireless_energy_input_hatch", "gtmthings:luv_2a_wireless_energy_input_hatch", "gtmthings:luv_4a_wireless_energy_input_hatch", "gtmthings:luv_64a_wireless_energy_input_hatch", "gtmthings:uv_16a_wireless_energy_input_hatch", "gtmthings:uv_2a_wireless_energy_input_hatch", "gtmthings:uv_4a_wireless_energy_input_hatch", "gtmthings:uv_64a_wireless_energy_input_hatch", "gtmthings:zpm_16a_wireless_energy_input_hatch", "gtmthings:zpm_2a_wireless_energy_input_hatch", "gtmthings:zpm_4a_wireless_energy_input_hatch", "gtmthings:zpm_64a_wireless_energy_input_hatch"], ["gtceu:maintenance_hatch"], ["gtceu:max_1024a_laser_target_hatch", "gtceu:max_1048576a_laser_target_hatch", "gtceu:max_16384a_laser_target_hatch", "gtceu:max_16777216a_laser_target_hatch", "gtceu:max_256a_laser_target_hatch", "gtceu:max_262144a_laser_target_hatch", "gtceu:max_4096a_laser_target_hatch", "gtceu:max_4194304a_laser_target_hatch", "gtceu:max_65536a_laser_target_hatch", "gtceu:max_67108864a_laser_target_hatch", "gtceu:opv_1024a_laser_target_hatch", "gtceu:opv_1048576a_laser_target_hatch", "gtceu:opv_16384a_laser_target_hatch", "gtceu:opv_16777216a_laser_target_hatch", "gtceu:opv_256a_laser_target_hatch", "gtceu:opv_262144a_laser_target_hatch", "gtceu:opv_4096a_laser_target_hatch", "gtceu:opv_4194304a_laser_target_hatch", "gtceu:opv_65536a_laser_target_hatch", "gtceu:opv_67108864a_laser_target_hatch", "gtceu:uev_1024a_laser_target_hatch", "gtceu:uev_1048576a_laser_target_hatch", "gtceu:uev_16384a_laser_target_hatch", "gtceu:uev_16777216a_laser_target_hatch", "gtceu:uev_256a_laser_target_hatch", "gtceu:uev_262144a_laser_target_hatch", "gtceu:uev_4096a_laser_target_hatch", "gtceu:uev_4194304a_laser_target_hatch", "gtceu:uev_65536a_laser_target_hatch", "gtceu:uev_67108864a_laser_target_hatch", "gtceu:uhv_1024a_laser_target_hatch", "gtceu:uhv_1048576a_laser_target_hatch", "gtceu:uhv_16384a_laser_target_hatch", "gtceu:uhv_16777216a_laser_target_hatch", "gtceu:uhv_256a_laser_target_hatch", "gtceu:uhv_262144a_laser_target_hatch", "gtceu:uhv_4096a_laser_target_hatch", "gtceu:uhv_4194304a_laser_target_hatch", "gtceu:uhv_65536a_laser_target_hatch", "gtceu:uhv_67108864a_laser_target_hatch", "gtceu:uiv_1024a_laser_target_hatch", "gtceu:uiv_1048576a_laser_target_hatch", "gtceu:uiv_16384a_laser_target_hatch", "gtceu:uiv_16777216a_laser_target_hatch", "gtceu:uiv_256a_laser_target_hatch", "gtceu:uiv_262144a_laser_target_hatch", "gtceu:uiv_4096a_laser_target_hatch", "gtceu:uiv_4194304a_laser_target_hatch", "gtceu:uiv_65536a_laser_target_hatch", "gtceu:uiv_67108864a_laser_target_hatch", "gtceu:uv_1024a_laser_target_hatch", "gtceu:uv_1048576a_laser_target_hatch", "gtceu:uv_16384a_laser_target_hatch", "gtceu:uv_16777216a_laser_target_hatch", "gtceu:uv_256a_laser_target_hatch", "gtceu:uv_262144a_laser_target_hatch", "gtceu:uv_4096a_laser_target_hatch", "gtceu:uv_4194304a_laser_target_hatch", "gtceu:uv_65536a_laser_target_hatch", "gtceu:uv_67108864a_laser_target_hatch", "gtceu:uxv_1024a_laser_target_hatch", "gtceu:uxv_1048576a_laser_target_hatch", "gtceu:uxv_16384a_laser_target_hatch", "gtceu:uxv_16777216a_laser_target_hatch", "gtceu:uxv_256a_laser_target_hatch", "gtceu:uxv_262144a_laser_target_hatch", "gtceu:uxv_4096a_laser_target_hatch", "gtceu:uxv_4194304a_laser_target_hatch", "gtceu:uxv_65536a_laser_target_hatch", "gtceu:uxv_67108864a_laser_target_hatch", "gtceu:zpm_1024a_laser_target_hatch", "gtceu:zpm_1048576a_laser_target_hatch", "gtceu:zpm_16384a_laser_target_hatch", "gtceu:zpm_16777216a_laser_target_hatch", "gtceu:zpm_256a_laser_target_hatch", "gtceu:zpm_262144a_laser_target_hatch", "gtceu:zpm_4096a_laser_target_hatch", "gtceu:zpm_4194304a_laser_target_hatch", "gtceu:zpm_65536a_laser_target_hatch", "gtceu:zpm_67108864a_laser_target_hatch", "gtmthings:max_1024a_wireless_laser_target_hatch", "gtmthings:max_1048576a_wireless_laser_target_hatch", "gtmthings:max_16384a_wireless_laser_target_hatch", "gtmthings:max_16777216a_wireless_laser_target_hatch", "gtmthings:max_256a_wireless_laser_target_hatch", "gtmthings:max_262144a_wireless_laser_target_hatch", "gtmthings:max_4096a_wireless_laser_target_hatch", "gtmthings:max_4194304a_wireless_laser_target_hatch", "gtmthings:max_65536a_wireless_laser_target_hatch", "gtmthings:max_67108864a_wireless_laser_target_hatch", "gtmthings:opv_1024a_wireless_laser_target_hatch", "gtmthings:opv_1048576a_wireless_laser_target_hatch", "gtmthings:opv_16384a_wireless_laser_target_hatch", "gtmthings:opv_16777216a_wireless_laser_target_hatch", "gtmthings:opv_256a_wireless_laser_target_hatch", "gtmthings:opv_262144a_wireless_laser_target_hatch", "gtmthings:opv_4096a_wireless_laser_target_hatch", "gtmthings:opv_4194304a_wireless_laser_target_hatch", "gtmthings:opv_65536a_wireless_laser_target_hatch", "gtmthings:opv_67108864a_wireless_laser_target_hatch", "gtmthings:uev_1024a_wireless_laser_target_hatch", "gtmthings:uev_1048576a_wireless_laser_target_hatch", "gtmthings:uev_16384a_wireless_laser_target_hatch", "gtmthings:uev_16777216a_wireless_laser_target_hatch", "gtmthings:uev_256a_wireless_laser_target_hatch", "gtmthings:uev_262144a_wireless_laser_target_hatch", "gtmthings:uev_4096a_wireless_laser_target_hatch", "gtmthings:uev_4194304a_wireless_laser_target_hatch", "gtmthings:uev_65536a_wireless_laser_target_hatch", "gtmthings:uev_67108864a_wireless_laser_target_hatch", "gtmthings:uhv_1024a_wireless_laser_target_hatch", "gtmthings:uhv_1048576a_wireless_laser_target_hatch", "gtmthings:uhv_16384a_wireless_laser_target_hatch", "gtmthings:uhv_16777216a_wireless_laser_target_hatch", "gtmthings:uhv_256a_wireless_laser_target_hatch", "gtmthings:uhv_262144a_wireless_laser_target_hatch", "gtmthings:uhv_4096a_wireless_laser_target_hatch", "gtmthings:uhv_4194304a_wireless_laser_target_hatch", "gtmthings:uhv_65536a_wireless_laser_target_hatch", "gtmthings:uhv_67108864a_wireless_laser_target_hatch", "gtmthings:uiv_1024a_wireless_laser_target_hatch", "gtmthings:uiv_1048576a_wireless_laser_target_hatch", "gtmthings:uiv_16384a_wireless_laser_target_hatch", "gtmthings:uiv_16777216a_wireless_laser_target_hatch", "gtmthings:uiv_256a_wireless_laser_target_hatch", "gtmthings:uiv_262144a_wireless_laser_target_hatch", "gtmthings:uiv_4096a_wireless_laser_target_hatch", "gtmthings:uiv_4194304a_wireless_laser_target_hatch", "gtmthings:uiv_65536a_wireless_laser_target_hatch", "gtmthings:uiv_67108864a_wireless_laser_target_hatch", "gtmthings:uv_1024a_wireless_laser_target_hatch", "gtmthings:uv_1048576a_wireless_laser_target_hatch", "gtmthings:uv_16384a_wireless_laser_target_hatch", "gtmthings:uv_16777216a_wireless_laser_target_hatch", "gtmthings:uv_256a_wireless_laser_target_hatch", "gtmthings:uv_262144a_wireless_laser_target_hatch", "gtmthings:uv_4096a_wireless_laser_target_hatch", "gtmthings:uv_4194304a_wireless_laser_target_hatch", "gtmthings:uv_65536a_wireless_laser_target_hatch", "gtmthings:uv_67108864a_wireless_laser_target_hatch", "gtmthings:uxv_1024a_wireless_laser_target_hatch", "gtmthings:uxv_1048576a_wireless_laser_target_hatch", "gtmthings:uxv_16384a_wireless_laser_target_hatch", "gtmthings:uxv_16777216a_wireless_laser_target_hatch", "gtmthings:uxv_256a_wireless_laser_target_hatch", "gtmthings:uxv_262144a_wireless_laser_target_hatch", "gtmthings:uxv_4096a_wireless_laser_target_hatch", "gtmthings:uxv_4194304a_wireless_laser_target_hatch", "gtmthings:uxv_65536a_wireless_laser_target_hatch", "gtmthings:uxv_67108864a_wireless_laser_target_hatch", "gtmthings:zpm_1024a_wireless_laser_target_hatch", "gtmthings:zpm_1048576a_wireless_laser_target_hatch", "gtmthings:zpm_16384a_wireless_laser_target_hatch", "gtmthings:zpm_16777216a_wireless_laser_target_hatch", "gtmthings:zpm_256a_wireless_laser_target_hatch", "gtmthings:zpm_262144a_wireless_laser_target_hatch", "gtmthings:zpm_4096a_wireless_laser_target_hatch", "gtmthings:zpm_4194304a_wireless_laser_target_hatch", "gtmthings:zpm_65536a_wireless_laser_target_hatch", "gtmthings:zpm_67108864a_wireless_laser_target_hatch"], ["gtceu:max_1024a_laser_target_hatch", "gtceu:max_1048576a_laser_target_hatch", "gtceu:max_16384a_laser_target_hatch", "gtceu:max_16777216a_laser_target_hatch", "gtceu:max_256a_laser_target_hatch", "gtceu:max_262144a_laser_target_hatch", "gtceu:max_4096a_laser_target_hatch", "gtceu:max_4194304a_laser_target_hatch", "gtceu:max_65536a_laser_target_hatch", "gtceu:max_67108864a_laser_target_hatch", "gtceu:opv_1024a_laser_target_hatch", "gtceu:opv_1048576a_laser_target_hatch", "gtceu:opv_16384a_laser_target_hatch", "gtceu:opv_16777216a_laser_target_hatch", "gtceu:opv_256a_laser_target_hatch", "gtceu:opv_262144a_laser_target_hatch", "gtceu:opv_4096a_laser_target_hatch", "gtceu:opv_4194304a_laser_target_hatch", "gtceu:opv_65536a_laser_target_hatch", "gtceu:opv_67108864a_laser_target_hatch", "gtceu:uev_1024a_laser_target_hatch", "gtceu:uev_1048576a_laser_target_hatch", "gtceu:uev_16384a_laser_target_hatch", "gtceu:uev_16777216a_laser_target_hatch", "gtceu:uev_256a_laser_target_hatch", "gtceu:uev_262144a_laser_target_hatch", "gtceu:uev_4096a_laser_target_hatch", "gtceu:uev_4194304a_laser_target_hatch", "gtceu:uev_65536a_laser_target_hatch", "gtceu:uev_67108864a_laser_target_hatch", "gtceu:uhv_1024a_laser_target_hatch", "gtceu:uhv_1048576a_laser_target_hatch", "gtceu:uhv_16384a_laser_target_hatch", "gtceu:uhv_16777216a_laser_target_hatch", "gtceu:uhv_256a_laser_target_hatch", "gtceu:uhv_262144a_laser_target_hatch", "gtceu:uhv_4096a_laser_target_hatch", "gtceu:uhv_4194304a_laser_target_hatch", "gtceu:uhv_65536a_laser_target_hatch", "gtceu:uhv_67108864a_laser_target_hatch", "gtceu:uiv_1024a_laser_target_hatch", "gtceu:uiv_1048576a_laser_target_hatch", "gtceu:uiv_16384a_laser_target_hatch", "gtceu:uiv_16777216a_laser_target_hatch", "gtceu:uiv_256a_laser_target_hatch", "gtceu:uiv_262144a_laser_target_hatch", "gtceu:uiv_4096a_laser_target_hatch", "gtceu:uiv_4194304a_laser_target_hatch", "gtceu:uiv_65536a_laser_target_hatch", "gtceu:uiv_67108864a_laser_target_hatch", "gtceu:uv_1024a_laser_target_hatch", "gtceu:uv_1048576a_laser_target_hatch", "gtceu:uv_16384a_laser_target_hatch", "gtceu:uv_16777216a_laser_target_hatch", "gtceu:uv_256a_laser_target_hatch", "gtceu:uv_262144a_laser_target_hatch", "gtceu:uv_4096a_laser_target_hatch", "gtceu:uv_4194304a_laser_target_hatch", "gtceu:uv_65536a_laser_target_hatch", "gtceu:uv_67108864a_laser_target_hatch", "gtceu:uxv_1024a_laser_target_hatch", "gtceu:uxv_1048576a_laser_target_hatch", "gtceu:uxv_16384a_laser_target_hatch", "gtceu:uxv_16777216a_laser_target_hatch", "gtceu:uxv_256a_laser_target_hatch", "gtceu:uxv_262144a_laser_target_hatch", "gtceu:uxv_4096a_laser_target_hatch", "gtceu:uxv_4194304a_laser_target_hatch", "gtceu:uxv_65536a_laser_target_hatch", "gtceu:uxv_67108864a_laser_target_hatch", "gtmthings:max_1024a_wireless_laser_target_hatch", "gtmthings:max_1048576a_wireless_laser_target_hatch", "gtmthings:max_16384a_wireless_laser_target_hatch", "gtmthings:max_16777216a_wireless_laser_target_hatch", "gtmthings:max_256a_wireless_laser_target_hatch", "gtmthings:max_262144a_wireless_laser_target_hatch", "gtmthings:max_4096a_wireless_laser_target_hatch", "gtmthings:max_4194304a_wireless_laser_target_hatch", "gtmthings:max_65536a_wireless_laser_target_hatch", "gtmthings:max_67108864a_wireless_laser_target_hatch", "gtmthings:opv_1024a_wireless_laser_target_hatch", "gtmthings:opv_1048576a_wireless_laser_target_hatch", "gtmthings:opv_16384a_wireless_laser_target_hatch", "gtmthings:opv_16777216a_wireless_laser_target_hatch", "gtmthings:opv_256a_wireless_laser_target_hatch", "gtmthings:opv_262144a_wireless_laser_target_hatch", "gtmthings:opv_4096a_wireless_laser_target_hatch", "gtmthings:opv_4194304a_wireless_laser_target_hatch", "gtmthings:opv_65536a_wireless_laser_target_hatch", "gtmthings:opv_67108864a_wireless_laser_target_hatch", "gtmthings:uev_1024a_wireless_laser_target_hatch", "gtmthings:uev_1048576a_wireless_laser_target_hatch", "gtmthings:uev_16384a_wireless_laser_target_hatch", "gtmthings:uev_16777216a_wireless_laser_target_hatch", "gtmthings:uev_256a_wireless_laser_target_hatch", "gtmthings:uev_262144a_wireless_laser_target_hatch", "gtmthings:uev_4096a_wireless_laser_target_hatch", "gtmthings:uev_4194304a_wireless_laser_target_hatch", "gtmthings:uev_65536a_wireless_laser_target_hatch", "gtmthings:uev_67108864a_wireless_laser_target_hatch", "gtmthings:uhv_1024a_wireless_laser_target_hatch", "gtmthings:uhv_1048576a_wireless_laser_target_hatch", "gtmthings:uhv_16384a_wireless_laser_target_hatch", "gtmthings:uhv_16777216a_wireless_laser_target_hatch", "gtmthings:uhv_256a_wireless_laser_target_hatch", "gtmthings:uhv_262144a_wireless_laser_target_hatch", "gtmthings:uhv_4096a_wireless_laser_target_hatch", "gtmthings:uhv_4194304a_wireless_laser_target_hatch", "gtmthings:uhv_65536a_wireless_laser_target_hatch", "gtmthings:uhv_67108864a_wireless_laser_target_hatch", "gtmthings:uiv_1024a_wireless_laser_target_hatch", "gtmthings:uiv_1048576a_wireless_laser_target_hatch", "gtmthings:uiv_16384a_wireless_laser_target_hatch", "gtmthings:uiv_16777216a_wireless_laser_target_hatch", "gtmthings:uiv_256a_wireless_laser_target_hatch", "gtmthings:uiv_262144a_wireless_laser_target_hatch", "gtmthings:uiv_4096a_wireless_laser_target_hatch", "gtmthings:uiv_4194304a_wireless_laser_target_hatch", "gtmthings:uiv_65536a_wireless_laser_target_hatch", "gtmthings:uiv_67108864a_wireless_laser_target_hatch", "gtmthings:uv_1024a_wireless_laser_target_hatch", "gtmthings:uv_1048576a_wireless_laser_target_hatch", "gtmthings:uv_16384a_wireless_laser_target_hatch", "gtmthings:uv_16777216a_wireless_laser_target_hatch", "gtmthings:uv_256a_wireless_laser_target_hatch", "gtmthings:uv_262144a_wireless_laser_target_hatch", "gtmthings:uv_4096a_wireless_laser_target_hatch", "gtmthings:uv_4194304a_wireless_laser_target_hatch", "gtmthings:uv_65536a_wireless_laser_target_hatch", "gtmthings:uv_67108864a_wireless_laser_target_hatch", "gtmthings:uxv_1024a_wireless_laser_target_hatch", "gtmthings:uxv_1048576a_wireless_laser_target_hatch", "gtmthings:uxv_16384a_wireless_laser_target_hatch", "gtmthings:uxv_16777216a_wireless_laser_target_hatch", "gtmthings:uxv_256a_wireless_laser_target_hatch", "gtmthings:uxv_262144a_wireless_laser_target_hatch", "gtmthings:uxv_4096a_wireless_laser_target_hatch", "gtmthings:uxv_4194304a_wireless_laser_target_hatch", "gtmthings:uxv_65536a_wireless_laser_target_hatch", "gtmthings:uxv_67108864a_wireless_laser_target_hatch"], ["gtceu:max_1024a_laser_target_hatch", "gtceu:max_1048576a_laser_target_hatch", "gtceu:max_16384a_laser_target_hatch", "gtceu:max_16777216a_laser_target_hatch", "gtceu:max_256a_laser_target_hatch", "gtceu:max_262144a_laser_target_hatch", "gtceu:max_4096a_laser_target_hatch", "gtceu:max_4194304a_laser_target_hatch", "gtceu:max_65536a_laser_target_hatch", "gtceu:max_67108864a_laser_target_hatch", "gtceu:opv_1024a_laser_target_hatch", "gtceu:opv_1048576a_laser_target_hatch", "gtceu:opv_16384a_laser_target_hatch", "gtceu:opv_16777216a_laser_target_hatch", "gtceu:opv_256a_laser_target_hatch", "gtceu:opv_262144a_laser_target_hatch", "gtceu:opv_4096a_laser_target_hatch", "gtceu:opv_4194304a_laser_target_hatch", "gtceu:opv_65536a_laser_target_hatch", "gtceu:opv_67108864a_laser_target_hatch", "gtceu:uev_1024a_laser_target_hatch", "gtceu:uev_1048576a_laser_target_hatch", "gtceu:uev_16384a_laser_target_hatch", "gtceu:uev_16777216a_laser_target_hatch", "gtceu:uev_256a_laser_target_hatch", "gtceu:uev_262144a_laser_target_hatch", "gtceu:uev_4096a_laser_target_hatch", "gtceu:uev_4194304a_laser_target_hatch", "gtceu:uev_65536a_laser_target_hatch", "gtceu:uev_67108864a_laser_target_hatch", "gtceu:uhv_1024a_laser_target_hatch", "gtceu:uhv_1048576a_laser_target_hatch", "gtceu:uhv_16384a_laser_target_hatch", "gtceu:uhv_16777216a_laser_target_hatch", "gtceu:uhv_256a_laser_target_hatch", "gtceu:uhv_262144a_laser_target_hatch", "gtceu:uhv_4096a_laser_target_hatch", "gtceu:uhv_4194304a_laser_target_hatch", "gtceu:uhv_65536a_laser_target_hatch", "gtceu:uhv_67108864a_laser_target_hatch", "gtceu:uiv_1024a_laser_target_hatch", "gtceu:uiv_1048576a_laser_target_hatch", "gtceu:uiv_16384a_laser_target_hatch", "gtceu:uiv_16777216a_laser_target_hatch", "gtceu:uiv_256a_laser_target_hatch", "gtceu:uiv_262144a_laser_target_hatch", "gtceu:uiv_4096a_laser_target_hatch", "gtceu:uiv_4194304a_laser_target_hatch", "gtceu:uiv_65536a_laser_target_hatch", "gtceu:uiv_67108864a_laser_target_hatch", "gtceu:uxv_1024a_laser_target_hatch", "gtceu:uxv_1048576a_laser_target_hatch", "gtceu:uxv_16384a_laser_target_hatch", "gtceu:uxv_16777216a_laser_target_hatch", "gtceu:uxv_256a_laser_target_hatch", "gtceu:uxv_262144a_laser_target_hatch", "gtceu:uxv_4096a_laser_target_hatch", "gtceu:uxv_4194304a_laser_target_hatch", "gtceu:uxv_65536a_laser_target_hatch", "gtceu:uxv_67108864a_laser_target_hatch", "gtmthings:max_1024a_wireless_laser_target_hatch", "gtmthings:max_1048576a_wireless_laser_target_hatch", "gtmthings:max_16384a_wireless_laser_target_hatch", "gtmthings:max_16777216a_wireless_laser_target_hatch", "gtmthings:max_256a_wireless_laser_target_hatch", "gtmthings:max_262144a_wireless_laser_target_hatch", "gtmthings:max_4096a_wireless_laser_target_hatch", "gtmthings:max_4194304a_wireless_laser_target_hatch", "gtmthings:max_65536a_wireless_laser_target_hatch", "gtmthings:max_67108864a_wireless_laser_target_hatch", "gtmthings:opv_1024a_wireless_laser_target_hatch", "gtmthings:opv_1048576a_wireless_laser_target_hatch", "gtmthings:opv_16384a_wireless_laser_target_hatch", "gtmthings:opv_16777216a_wireless_laser_target_hatch", "gtmthings:opv_256a_wireless_laser_target_hatch", "gtmthings:opv_262144a_wireless_laser_target_hatch", "gtmthings:opv_4096a_wireless_laser_target_hatch", "gtmthings:opv_4194304a_wireless_laser_target_hatch", "gtmthings:opv_65536a_wireless_laser_target_hatch", "gtmthings:opv_67108864a_wireless_laser_target_hatch", "gtmthings:uev_1024a_wireless_laser_target_hatch", "gtmthings:uev_1048576a_wireless_laser_target_hatch", "gtmthings:uev_16384a_wireless_laser_target_hatch", "gtmthings:uev_16777216a_wireless_laser_target_hatch", "gtmthings:uev_256a_wireless_laser_target_hatch", "gtmthings:uev_262144a_wireless_laser_target_hatch", "gtmthings:uev_4096a_wireless_laser_target_hatch", "gtmthings:uev_4194304a_wireless_laser_target_hatch", "gtmthings:uev_65536a_wireless_laser_target_hatch", "gtmthings:uev_67108864a_wireless_laser_target_hatch", "gtmthings:uhv_1024a_wireless_laser_target_hatch", "gtmthings:uhv_1048576a_wireless_laser_target_hatch", "gtmthings:uhv_16384a_wireless_laser_target_hatch", "gtmthings:uhv_16777216a_wireless_laser_target_hatch", "gtmthings:uhv_256a_wireless_laser_target_hatch", "gtmthings:uhv_262144a_wireless_laser_target_hatch", "gtmthings:uhv_4096a_wireless_laser_target_hatch", "gtmthings:uhv_4194304a_wireless_laser_target_hatch", "gtmthings:uhv_65536a_wireless_laser_target_hatch", "gtmthings:uhv_67108864a_wireless_laser_target_hatch", "gtmthings:uiv_1024a_wireless_laser_target_hatch", "gtmthings:uiv_1048576a_wireless_laser_target_hatch", "gtmthings:uiv_16384a_wireless_laser_target_hatch", "gtmthings:uiv_16777216a_wireless_laser_target_hatch", "gtmthings:uiv_256a_wireless_laser_target_hatch", "gtmthings:uiv_262144a_wireless_laser_target_hatch", "gtmthings:uiv_4096a_wireless_laser_target_hatch", "gtmthings:uiv_4194304a_wireless_laser_target_hatch", "gtmthings:uiv_65536a_wireless_laser_target_hatch", "gtmthings:uiv_67108864a_wireless_laser_target_hatch", "gtmthings:uxv_1024a_wireless_laser_target_hatch", "gtmthings:uxv_1048576a_wireless_laser_target_hatch", "gtmthings:uxv_16384a_wireless_laser_target_hatch", "gtmthings:uxv_16777216a_wireless_laser_target_hatch", "gtmthings:uxv_256a_wireless_laser_target_hatch", "gtmthings:uxv_262144a_wireless_laser_target_hatch", "gtmthings:uxv_4096a_wireless_laser_target_hatch", "gtmthings:uxv_4194304a_wireless_laser_target_hatch", "gtmthings:uxv_65536a_wireless_laser_target_hatch", "gtmthings:uxv_67108864a_wireless_laser_target_hatch"], ["gtceu:max_1024a_laser_target_hatch", "gtceu:max_1048576a_laser_target_hatch", "gtceu:max_16384a_laser_target_hatch", "gtceu:max_16777216a_laser_target_hatch", "gtceu:max_256a_laser_target_hatch", "gtceu:max_262144a_laser_target_hatch", "gtceu:max_4096a_laser_target_hatch", "gtceu:max_4194304a_laser_target_hatch", "gtceu:max_65536a_laser_target_hatch", "gtceu:max_67108864a_laser_target_hatch", "gtceu:opv_1024a_laser_target_hatch", "gtceu:opv_1048576a_laser_target_hatch", "gtceu:opv_16384a_laser_target_hatch", "gtceu:opv_16777216a_laser_target_hatch", "gtceu:opv_256a_laser_target_hatch", "gtceu:opv_262144a_laser_target_hatch", "gtceu:opv_4096a_laser_target_hatch", "gtceu:opv_4194304a_laser_target_hatch", "gtceu:opv_65536a_laser_target_hatch", "gtceu:opv_67108864a_laser_target_hatch", "gtceu:uev_1024a_laser_target_hatch", "gtceu:uev_1048576a_laser_target_hatch", "gtceu:uev_16384a_laser_target_hatch", "gtceu:uev_16777216a_laser_target_hatch", "gtceu:uev_256a_laser_target_hatch", "gtceu:uev_262144a_laser_target_hatch", "gtceu:uev_4096a_laser_target_hatch", "gtceu:uev_4194304a_laser_target_hatch", "gtceu:uev_65536a_laser_target_hatch", "gtceu:uev_67108864a_laser_target_hatch", "gtceu:uiv_1024a_laser_target_hatch", "gtceu:uiv_1048576a_laser_target_hatch", "gtceu:uiv_16384a_laser_target_hatch", "gtceu:uiv_16777216a_laser_target_hatch", "gtceu:uiv_256a_laser_target_hatch", "gtceu:uiv_262144a_laser_target_hatch", "gtceu:uiv_4096a_laser_target_hatch", "gtceu:uiv_4194304a_laser_target_hatch", "gtceu:uiv_65536a_laser_target_hatch", "gtceu:uiv_67108864a_laser_target_hatch", "gtceu:uxv_1024a_laser_target_hatch", "gtceu:uxv_1048576a_laser_target_hatch", "gtceu:uxv_16384a_laser_target_hatch", "gtceu:uxv_16777216a_laser_target_hatch", "gtceu:uxv_256a_laser_target_hatch", "gtceu:uxv_262144a_laser_target_hatch", "gtceu:uxv_4096a_laser_target_hatch", "gtceu:uxv_4194304a_laser_target_hatch", "gtceu:uxv_65536a_laser_target_hatch", "gtceu:uxv_67108864a_laser_target_hatch", "gtmthings:max_1024a_wireless_laser_target_hatch", "gtmthings:max_1048576a_wireless_laser_target_hatch", "gtmthings:max_16384a_wireless_laser_target_hatch", "gtmthings:max_16777216a_wireless_laser_target_hatch", "gtmthings:max_256a_wireless_laser_target_hatch", "gtmthings:max_262144a_wireless_laser_target_hatch", "gtmthings:max_4096a_wireless_laser_target_hatch", "gtmthings:max_4194304a_wireless_laser_target_hatch", "gtmthings:max_65536a_wireless_laser_target_hatch", "gtmthings:max_67108864a_wireless_laser_target_hatch", "gtmthings:opv_1024a_wireless_laser_target_hatch", "gtmthings:opv_1048576a_wireless_laser_target_hatch", "gtmthings:opv_16384a_wireless_laser_target_hatch", "gtmthings:opv_16777216a_wireless_laser_target_hatch", "gtmthings:opv_256a_wireless_laser_target_hatch", "gtmthings:opv_262144a_wireless_laser_target_hatch", "gtmthings:opv_4096a_wireless_laser_target_hatch", "gtmthings:opv_4194304a_wireless_laser_target_hatch", "gtmthings:opv_65536a_wireless_laser_target_hatch", "gtmthings:opv_67108864a_wireless_laser_target_hatch", "gtmthings:uev_1024a_wireless_laser_target_hatch", "gtmthings:uev_1048576a_wireless_laser_target_hatch", "gtmthings:uev_16384a_wireless_laser_target_hatch", "gtmthings:uev_16777216a_wireless_laser_target_hatch", "gtmthings:uev_256a_wireless_laser_target_hatch", "gtmthings:uev_262144a_wireless_laser_target_hatch", "gtmthings:uev_4096a_wireless_laser_target_hatch", "gtmthings:uev_4194304a_wireless_laser_target_hatch", "gtmthings:uev_65536a_wireless_laser_target_hatch", "gtmthings:uev_67108864a_wireless_laser_target_hatch", "gtmthings:uiv_1024a_wireless_laser_target_hatch", "gtmthings:uiv_1048576a_wireless_laser_target_hatch", "gtmthings:uiv_16384a_wireless_laser_target_hatch", "gtmthings:uiv_16777216a_wireless_laser_target_hatch", "gtmthings:uiv_256a_wireless_laser_target_hatch", "gtmthings:uiv_262144a_wireless_laser_target_hatch", "gtmthings:uiv_4096a_wireless_laser_target_hatch", "gtmthings:uiv_4194304a_wireless_laser_target_hatch", "gtmthings:uiv_65536a_wireless_laser_target_hatch", "gtmthings:uiv_67108864a_wireless_laser_target_hatch", "gtmthings:uxv_1024a_wireless_laser_target_hatch", "gtmthings:uxv_1048576a_wireless_laser_target_hatch", "gtmthings:uxv_16384a_wireless_laser_target_hatch", "gtmthings:uxv_16777216a_wireless_laser_target_hatch", "gtmthings:uxv_256a_wireless_laser_target_hatch", "gtmthings:uxv_262144a_wireless_laser_target_hatch", "gtmthings:uxv_4096a_wireless_laser_target_hatch", "gtmthings:uxv_4194304a_wireless_laser_target_hatch", "gtmthings:uxv_65536a_wireless_laser_target_hatch", "gtmthings:uxv_67108864a_wireless_laser_target_hatch"], ["gtceu:max_1024a_laser_target_hatch", "gtceu:max_1048576a_laser_target_hatch", "gtceu:max_16384a_laser_target_hatch", "gtceu:max_16777216a_laser_target_hatch", "gtceu:max_256a_laser_target_hatch", "gtceu:max_262144a_laser_target_hatch", "gtceu:max_4096a_laser_target_hatch", "gtceu:max_4194304a_laser_target_hatch", "gtceu:max_65536a_laser_target_hatch", "gtceu:max_67108864a_laser_target_hatch", "gtceu:opv_1024a_laser_target_hatch", "gtceu:opv_1048576a_laser_target_hatch", "gtceu:opv_16384a_laser_target_hatch", "gtceu:opv_16777216a_laser_target_hatch", "gtceu:opv_256a_laser_target_hatch", "gtceu:opv_262144a_laser_target_hatch", "gtceu:opv_4096a_laser_target_hatch", "gtceu:opv_4194304a_laser_target_hatch", "gtceu:opv_65536a_laser_target_hatch", "gtceu:opv_67108864a_laser_target_hatch", "gtceu:uiv_1024a_laser_target_hatch", "gtceu:uiv_1048576a_laser_target_hatch", "gtceu:uiv_16384a_laser_target_hatch", "gtceu:uiv_16777216a_laser_target_hatch", "gtceu:uiv_256a_laser_target_hatch", "gtceu:uiv_262144a_laser_target_hatch", "gtceu:uiv_4096a_laser_target_hatch", "gtceu:uiv_4194304a_laser_target_hatch", "gtceu:uiv_65536a_laser_target_hatch", "gtceu:uiv_67108864a_laser_target_hatch", "gtceu:uxv_1024a_laser_target_hatch", "gtceu:uxv_1048576a_laser_target_hatch", "gtceu:uxv_16384a_laser_target_hatch", "gtceu:uxv_16777216a_laser_target_hatch", "gtceu:uxv_256a_laser_target_hatch", "gtceu:uxv_262144a_laser_target_hatch", "gtceu:uxv_4096a_laser_target_hatch", "gtceu:uxv_4194304a_laser_target_hatch", "gtceu:uxv_65536a_laser_target_hatch", "gtceu:uxv_67108864a_laser_target_hatch", "gtmthings:max_1024a_wireless_laser_target_hatch", "gtmthings:max_1048576a_wireless_laser_target_hatch", "gtmthings:max_16384a_wireless_laser_target_hatch", "gtmthings:max_16777216a_wireless_laser_target_hatch", "gtmthings:max_256a_wireless_laser_target_hatch", "gtmthings:max_262144a_wireless_laser_target_hatch", "gtmthings:max_4096a_wireless_laser_target_hatch", "gtmthings:max_4194304a_wireless_laser_target_hatch", "gtmthings:max_65536a_wireless_laser_target_hatch", "gtmthings:max_67108864a_wireless_laser_target_hatch", "gtmthings:opv_1024a_wireless_laser_target_hatch", "gtmthings:opv_1048576a_wireless_laser_target_hatch", "gtmthings:opv_16384a_wireless_laser_target_hatch", "gtmthings:opv_16777216a_wireless_laser_target_hatch", "gtmthings:opv_256a_wireless_laser_target_hatch", "gtmthings:opv_262144a_wireless_laser_target_hatch", "gtmthings:opv_4096a_wireless_laser_target_hatch", "gtmthings:opv_4194304a_wireless_laser_target_hatch", "gtmthings:opv_65536a_wireless_laser_target_hatch", "gtmthings:opv_67108864a_wireless_laser_target_hatch", "gtmthings:uiv_1024a_wireless_laser_target_hatch", "gtmthings:uiv_1048576a_wireless_laser_target_hatch", "gtmthings:uiv_16384a_wireless_laser_target_hatch", "gtmthings:uiv_16777216a_wireless_laser_target_hatch", "gtmthings:uiv_256a_wireless_laser_target_hatch", "gtmthings:uiv_262144a_wireless_laser_target_hatch", "gtmthings:uiv_4096a_wireless_laser_target_hatch", "gtmthings:uiv_4194304a_wireless_laser_target_hatch", "gtmthings:uiv_65536a_wireless_laser_target_hatch", "gtmthings:uiv_67108864a_wireless_laser_target_hatch", "gtmthings:uxv_1024a_wireless_laser_target_hatch", "gtmthings:uxv_1048576a_wireless_laser_target_hatch", "gtmthings:uxv_16384a_wireless_laser_target_hatch", "gtmthings:uxv_16777216a_wireless_laser_target_hatch", "gtmthings:uxv_256a_wireless_laser_target_hatch", "gtmthings:uxv_262144a_wireless_laser_target_hatch", "gtmthings:uxv_4096a_wireless_laser_target_hatch", "gtmthings:uxv_4194304a_wireless_laser_target_hatch", "gtmthings:uxv_65536a_wireless_laser_target_hatch", "gtmthings:uxv_67108864a_wireless_laser_target_hatch"], ["gtceu:max_1024a_laser_target_hatch", "gtceu:max_1048576a_laser_target_hatch", "gtceu:max_16384a_laser_target_hatch", "gtceu:max_16777216a_laser_target_hatch", "gtceu:max_256a_laser_target_hatch", "gtceu:max_262144a_laser_target_hatch", "gtceu:max_4096a_laser_target_hatch", "gtceu:max_4194304a_laser_target_hatch", "gtceu:max_65536a_laser_target_hatch", "gtceu:max_67108864a_laser_target_hatch", "gtceu:opv_1024a_laser_target_hatch", "gtceu:opv_1048576a_laser_target_hatch", "gtceu:opv_16384a_laser_target_hatch", "gtceu:opv_16777216a_laser_target_hatch", "gtceu:opv_256a_laser_target_hatch", "gtceu:opv_262144a_laser_target_hatch", "gtceu:opv_4096a_laser_target_hatch", "gtceu:opv_4194304a_laser_target_hatch", "gtceu:opv_65536a_laser_target_hatch", "gtceu:opv_67108864a_laser_target_hatch", "gtceu:uxv_1024a_laser_target_hatch", "gtceu:uxv_1048576a_laser_target_hatch", "gtceu:uxv_16384a_laser_target_hatch", "gtceu:uxv_16777216a_laser_target_hatch", "gtceu:uxv_256a_laser_target_hatch", "gtceu:uxv_262144a_laser_target_hatch", "gtceu:uxv_4096a_laser_target_hatch", "gtceu:uxv_4194304a_laser_target_hatch", "gtceu:uxv_65536a_laser_target_hatch", "gtceu:uxv_67108864a_laser_target_hatch", "gtmthings:max_1024a_wireless_laser_target_hatch", "gtmthings:max_1048576a_wireless_laser_target_hatch", "gtmthings:max_16384a_wireless_laser_target_hatch", "gtmthings:max_16777216a_wireless_laser_target_hatch", "gtmthings:max_256a_wireless_laser_target_hatch", "gtmthings:max_262144a_wireless_laser_target_hatch", "gtmthings:max_4096a_wireless_laser_target_hatch", "gtmthings:max_4194304a_wireless_laser_target_hatch", "gtmthings:max_65536a_wireless_laser_target_hatch", "gtmthings:max_67108864a_wireless_laser_target_hatch", "gtmthings:opv_1024a_wireless_laser_target_hatch", "gtmthings:opv_1048576a_wireless_laser_target_hatch", "gtmthings:opv_16384a_wireless_laser_target_hatch", "gtmthings:opv_16777216a_wireless_laser_target_hatch", "gtmthings:opv_256a_wireless_laser_target_hatch", "gtmthings:opv_262144a_wireless_laser_target_hatch", "gtmthings:opv_4096a_wireless_laser_target_hatch", "gtmthings:opv_4194304a_wireless_laser_target_hatch", "gtmthings:opv_65536a_wireless_laser_target_hatch", "gtmthings:opv_67108864a_wireless_laser_target_hatch", "gtmthings:uxv_1024a_wireless_laser_target_hatch", "gtmthings:uxv_1048576a_wireless_laser_target_hatch", "gtmthings:uxv_16384a_wireless_laser_target_hatch", "gtmthings:uxv_16777216a_wireless_laser_target_hatch", "gtmthings:uxv_256a_wireless_laser_target_hatch", "gtmthings:uxv_262144a_wireless_laser_target_hatch", "gtmthings:uxv_4096a_wireless_laser_target_hatch", "gtmthings:uxv_4194304a_wireless_laser_target_hatch", "gtmthings:uxv_65536a_wireless_laser_target_hatch", "gtmthings:uxv_67108864a_wireless_laser_target_hatch"], ["gtceu:max_energy_input_hatch", "gtceu:max_energy_input_hatch_16a", "gtceu:max_energy_input_hatch_4a", "gtceu:opv_energy_input_hatch", "gtceu:opv_energy_input_hatch_16a", "gtceu:opv_energy_input_hatch_4a", "gtceu:uev_energy_input_hatch", "gtceu:uev_energy_input_hatch_16a", "gtceu:uev_energy_input_hatch_4a", "gtceu:uhv_energy_input_hatch", "gtceu:uhv_energy_input_hatch_16a", "gtceu:uhv_energy_input_hatch_4a", "gtceu:uiv_energy_input_hatch", "gtceu:uiv_energy_input_hatch_16a", "gtceu:uiv_energy_input_hatch_4a", "gtceu:uv_energy_input_hatch", "gtceu:uv_energy_input_hatch_16a", "gtceu:uv_energy_input_hatch_4a", "gtceu:uxv_energy_input_hatch", "gtceu:uxv_energy_input_hatch_16a", "gtceu:uxv_energy_input_hatch_4a", "gtceu:zpm_energy_input_hatch", "gtceu:zpm_energy_input_hatch_16a", "gtceu:zpm_energy_input_hatch_4a", "gtmthings:max_16a_wireless_energy_input_hatch", "gtmthings:max_2a_wireless_energy_input_hatch", "gtmthings:max_4a_wireless_energy_input_hatch", "gtmthings:max_64a_wireless_energy_input_hatch", "gtmthings:opv_16a_wireless_energy_input_hatch", "gtmthings:opv_2a_wireless_energy_input_hatch", "gtmthings:opv_4a_wireless_energy_input_hatch", "gtmthings:opv_64a_wireless_energy_input_hatch", "gtmthings:uev_16a_wireless_energy_input_hatch", "gtmthings:uev_2a_wireless_energy_input_hatch", "gtmthings:uev_4a_wireless_energy_input_hatch", "gtmthings:uev_64a_wireless_energy_input_hatch", "gtmthings:uhv_16a_wireless_energy_input_hatch", "gtmthings:uhv_2a_wireless_energy_input_hatch", "gtmthings:uhv_4a_wireless_energy_input_hatch", "gtmthings:uhv_64a_wireless_energy_input_hatch", "gtmthings:uiv_16a_wireless_energy_input_hatch", "gtmthings:uiv_2a_wireless_energy_input_hatch", "gtmthings:uiv_4a_wireless_energy_input_hatch", "gtmthings:uiv_64a_wireless_energy_input_hatch", "gtmthings:uv_16a_wireless_energy_input_hatch", "gtmthings:uv_2a_wireless_energy_input_hatch", "gtmthings:uv_4a_wireless_energy_input_hatch", "gtmthings:uv_64a_wireless_energy_input_hatch", "gtmthings:uxv_16a_wireless_energy_input_hatch", "gtmthings:uxv_2a_wireless_energy_input_hatch", "gtmthings:uxv_4a_wireless_energy_input_hatch", "gtmthings:uxv_64a_wireless_energy_input_hatch", "gtmthings:zpm_16a_wireless_energy_input_hatch", "gtmthings:zpm_2a_wireless_energy_input_hatch", "gtmthings:zpm_4a_wireless_energy_input_hatch", "gtmthings:zpm_64a_wireless_energy_input_hatch"], ["gtceu:max_energy_input_hatch", "gtceu:max_energy_input_hatch_16a", "gtceu:max_energy_input_hatch_4a", "gtceu:opv_energy_input_hatch", "gtceu:opv_energy_input_hatch_16a", "gtceu:opv_energy_input_hatch_4a", "gtceu:uev_energy_input_hatch", "gtceu:uev_energy_input_hatch_16a", "gtceu:uev_energy_input_hatch_4a", "gtceu:uhv_energy_input_hatch", "gtceu:uhv_energy_input_hatch_16a", "gtceu:uhv_energy_input_hatch_4a", "gtceu:uiv_energy_input_hatch", "gtceu:uiv_energy_input_hatch_16a", "gtceu:uiv_energy_input_hatch_4a", "gtceu:uv_energy_input_hatch", "gtceu:uv_energy_input_hatch_16a", "gtceu:uv_energy_input_hatch_4a", "gtceu:uxv_energy_input_hatch", "gtceu:uxv_energy_input_hatch_16a", "gtceu:uxv_energy_input_hatch_4a", "gtmthings:max_16a_wireless_energy_input_hatch", "gtmthings:max_2a_wireless_energy_input_hatch", "gtmthings:max_4a_wireless_energy_input_hatch", "gtmthings:max_64a_wireless_energy_input_hatch", "gtmthings:opv_16a_wireless_energy_input_hatch", "gtmthings:opv_2a_wireless_energy_input_hatch", "gtmthings:opv_4a_wireless_energy_input_hatch", "gtmthings:opv_64a_wireless_energy_input_hatch", "gtmthings:uev_16a_wireless_energy_input_hatch", "gtmthings:uev_2a_wireless_energy_input_hatch", "gtmthings:uev_4a_wireless_energy_input_hatch", "gtmthings:uev_64a_wireless_energy_input_hatch", "gtmthings:uhv_16a_wireless_energy_input_hatch", "gtmthings:uhv_2a_wireless_energy_input_hatch", "gtmthings:uhv_4a_wireless_energy_input_hatch", "gtmthings:uhv_64a_wireless_energy_input_hatch", "gtmthings:uiv_16a_wireless_energy_input_hatch", "gtmthings:uiv_2a_wireless_energy_input_hatch", "gtmthings:uiv_4a_wireless_energy_input_hatch", "gtmthings:uiv_64a_wireless_energy_input_hatch", "gtmthings:uv_16a_wireless_energy_input_hatch", "gtmthings:uv_2a_wireless_energy_input_hatch", "gtmthings:uv_4a_wireless_energy_input_hatch", "gtmthings:uv_64a_wireless_energy_input_hatch", "gtmthings:uxv_16a_wireless_energy_input_hatch", "gtmthings:uxv_2a_wireless_energy_input_hatch", "gtmthings:uxv_4a_wireless_energy_input_hatch", "gtmthings:uxv_64a_wireless_energy_input_hatch"], ["gtceu:max_energy_input_hatch", "gtceu:max_energy_input_hatch_16a", "gtceu:max_energy_input_hatch_4a", "gtceu:opv_energy_input_hatch", "gtceu:opv_energy_input_hatch_16a", "gtceu:opv_energy_input_hatch_4a", "gtceu:uev_energy_input_hatch", "gtceu:uev_energy_input_hatch_16a", "gtceu:uev_energy_input_hatch_4a", "gtceu:uhv_energy_input_hatch", "gtceu:uhv_energy_input_hatch_16a", "gtceu:uhv_energy_input_hatch_4a", "gtceu:uiv_energy_input_hatch", "gtceu:uiv_energy_input_hatch_16a", "gtceu:uiv_energy_input_hatch_4a", "gtceu:uxv_energy_input_hatch", "gtceu:uxv_energy_input_hatch_16a", "gtceu:uxv_energy_input_hatch_4a", "gtmthings:max_16a_wireless_energy_input_hatch", "gtmthings:max_2a_wireless_energy_input_hatch", "gtmthings:max_4a_wireless_energy_input_hatch", "gtmthings:max_64a_wireless_energy_input_hatch", "gtmthings:opv_16a_wireless_energy_input_hatch", "gtmthings:opv_2a_wireless_energy_input_hatch", "gtmthings:opv_4a_wireless_energy_input_hatch", "gtmthings:opv_64a_wireless_energy_input_hatch", "gtmthings:uev_16a_wireless_energy_input_hatch", "gtmthings:uev_2a_wireless_energy_input_hatch", "gtmthings:uev_4a_wireless_energy_input_hatch", "gtmthings:uev_64a_wireless_energy_input_hatch", "gtmthings:uhv_16a_wireless_energy_input_hatch", "gtmthings:uhv_2a_wireless_energy_input_hatch", "gtmthings:uhv_4a_wireless_energy_input_hatch", "gtmthings:uhv_64a_wireless_energy_input_hatch", "gtmthings:uiv_16a_wireless_energy_input_hatch", "gtmthings:uiv_2a_wireless_energy_input_hatch", "gtmthings:uiv_4a_wireless_energy_input_hatch", "gtmthings:uiv_64a_wireless_energy_input_hatch", "gtmthings:uxv_16a_wireless_energy_input_hatch", "gtmthings:uxv_2a_wireless_energy_input_hatch", "gtmthings:uxv_4a_wireless_energy_input_hatch", "gtmthings:uxv_64a_wireless_energy_input_hatch"], ["gtceu:max_energy_input_hatch", "gtceu:max_energy_input_hatch_16a", "gtceu:max_energy_input_hatch_4a", "gtceu:opv_energy_input_hatch", "gtceu:opv_energy_input_hatch_16a", "gtceu:opv_energy_input_hatch_4a", "gtceu:uev_energy_input_hatch", "gtceu:uev_energy_input_hatch_16a", "gtceu:uev_energy_input_hatch_4a", "gtceu:uiv_energy_input_hatch", "gtceu:uiv_energy_input_hatch_16a", "gtceu:uiv_energy_input_hatch_4a", "gtceu:uxv_energy_input_hatch", "gtceu:uxv_energy_input_hatch_16a", "gtceu:uxv_energy_input_hatch_4a", "gtmthings:max_16a_wireless_energy_input_hatch", "gtmthings:max_2a_wireless_energy_input_hatch", "gtmthings:max_4a_wireless_energy_input_hatch", "gtmthings:max_64a_wireless_energy_input_hatch", "gtmthings:opv_16a_wireless_energy_input_hatch", "gtmthings:opv_2a_wireless_energy_input_hatch", "gtmthings:opv_4a_wireless_energy_input_hatch", "gtmthings:opv_64a_wireless_energy_input_hatch", "gtmthings:uev_16a_wireless_energy_input_hatch", "gtmthings:uev_2a_wireless_energy_input_hatch", "gtmthings:uev_4a_wireless_energy_input_hatch", "gtmthings:uev_64a_wireless_energy_input_hatch", "gtmthings:uiv_16a_wireless_energy_input_hatch", "gtmthings:uiv_2a_wireless_energy_input_hatch", "gtmthings:uiv_4a_wireless_energy_input_hatch", "gtmthings:uiv_64a_wireless_energy_input_hatch", "gtmthings:uxv_16a_wireless_energy_input_hatch", "gtmthings:uxv_2a_wireless_energy_input_hatch", "gtmthings:uxv_4a_wireless_energy_input_hatch", "gtmthings:uxv_64a_wireless_energy_input_hatch"], ["gtceu:uev_energy_input_hatch", "gtceu:uev_energy_input_hatch_16a", "gtceu:uev_energy_input_hatch_4a", "gtceu:uhv_energy_input_hatch", "gtceu:uhv_energy_input_hatch_16a", "gtceu:uhv_energy_input_hatch_4a", "gtmthings:uev_16a_wireless_energy_input_hatch", "gtmthings:uev_2a_wireless_energy_input_hatch", "gtmthings:uev_4a_wireless_energy_input_hatch", "gtmthings:uev_64a_wireless_energy_input_hatch", "gtmthings:uhv_16a_wireless_energy_input_hatch", "gtmthings:uhv_2a_wireless_energy_input_hatch", "gtmthings:uhv_4a_wireless_energy_input_hatch", "gtmthings:uhv_64a_wireless_energy_input_hatch"], ["gtceu:uev_energy_input_hatch", "gtceu:uev_energy_input_hatch_16a", "gtceu:uev_energy_input_hatch_4a", "gtmthings:uev_16a_wireless_energy_input_hatch", "gtmthings:uev_2a_wireless_energy_input_hatch", "gtmthings:uev_4a_wireless_energy_input_hatch", "gtmthings:uev_64a_wireless_energy_input_hatch"], ["gtceu:uv_energy_input_hatch", "gtceu:uv_energy_input_hatch_16a", "gtceu:uv_energy_input_hatch_4a", "gtceu:zpm_energy_input_hatch", "gtceu:zpm_energy_input_hatch_16a", "gtceu:zpm_energy_input_hatch_4a", "gtmthings:uv_16a_wireless_energy_input_hatch", "gtmthings:uv_2a_wireless_energy_input_hatch", "gtmthings:uv_4a_wireless_energy_input_hatch", "gtmthings:uv_64a_wireless_energy_input_hatch", "gtmthings:zpm_16a_wireless_energy_input_hatch", "gtmthings:zpm_2a_wireless_energy_input_hatch", "gtmthings:zpm_4a_wireless_energy_input_hatch", "gtmthings:zpm_64a_wireless_energy_input_hatch"], ["gtceu:uv_energy_input_hatch", "gtceu:uv_energy_input_hatch_16a", "gtceu:uv_energy_input_hatch_4a", "gtmthings:uv_16a_wireless_energy_input_hatch", "gtmthings:uv_2a_wireless_energy_input_hatch", "gtmthings:uv_4a_wireless_energy_input_hatch", "gtmthings:uv_64a_wireless_energy_input_hatch"]].map((ids2) => new Set(ids2));
  var structures = {
    "gtceu:a_mass_fabricator": [2, 1, 3, 4, 1, 1],
    "gtceu:active_transformer": [2, 2, 2, 4, 0, 0],
    "gtceu:advanced_assembly_line": [2, 0, 3, 0, 0, 1],
    "gtceu:advanced_hyper_reactor": [0, 0, 0, 0, 1, 0],
    "gtceu:advanced_infinite_driller": [2, 1, 3, 4, 0, 0],
    "gtceu:advanced_integrated_ore_processor": [0, 2, 0, 4, 0, 0],
    "gtceu:advanced_multi_smelter": [2, 2, 3, 4, 1, 0],
    "gtceu:advanced_neutron_activator": [2, 2, 3, 4, 1, 1],
    "gtceu:advanced_rare_earth_centrifugal": [2, 1, 3, 4, 1, 1],
    "gtceu:advanced_sps_crafting": [2, 1, 3, 4, 1, 1],
    "gtceu:advanced_vacuum_drying_furnace": [2, 1, 3, 4, 1, 0],
    "gtceu:aggregation_device": [32, 0, 3, 0, 0, 0],
    "gtceu:alloy_blast_smelter": [2, 0, 3, 0, 1, 0],
    "gtceu:annihilate_generator": [0, 0, 0, 0, 0, 0],
    "gtceu:assemble_plant": [2, 0, 3, 0, 1, 0],
    "gtceu:assembler_module": [2, 0, 3, 0, 0, 0],
    "gtceu:assembly_line": [2, 0, 3, 0, 0, 0],
    "gtceu:atomic_energy_excitation_plant": [2, 1, 3, 4, 1, 1],
    "gtceu:bedrock_drilling_rig": [2, 0, 3, 0, 1, 0],
    "gtceu:blaze_blast_furnace": [2, 0, 3, 0, 1, 0],
    "gtceu:block_conversion_room": [2, 0, 3, 0, 1, 0],
    "gtceu:bronze_large_boiler": [0, 0, 0, 0, 1, 0],
    "gtceu:charcoal_pile_igniter": [0, 0, 0, 0, 0, 0],
    "gtceu:chemical_distort": [0, 2, 0, 4, 1, 0],
    "gtceu:chemical_energy_devourer": [0, 0, 0, 0, 1, 0],
    "gtceu:chemical_plant": [2, 0, 3, 0, 1, 1],
    "gtceu:circuit_assembly_line": [2, 0, 3, 0, 1, 0],
    "gtceu:cleanroom": [3, 0, 3, 0, 9, 0],
    "gtceu:coke_oven": [0, 0, 0, 0, 0, 0],
    "gtceu:cold_ice_freezer": [2, 0, 3, 0, 1, 0],
    "gtceu:component_assembly_line": [2, 1, 3, 4, 1, 1],
    "gtceu:cooling_tower": [2, 1, 3, 4, 1, 1],
    "gtceu:cracker": [2, 0, 3, 0, 1, 0],
    "gtceu:create_aggregation": [1, 0, 3, 0, 0, 0],
    "gtceu:create_computation": [1, 0, 3, 0, 0, 0],
    "gtceu:crystalline_infinity": [2, 1, 3, 4, 1, 1],
    "gtceu:data_bank": [2, 0, 3, 0, 1, 0],
    "gtceu:decay_hastener": [2, 0, 3, 0, 1, 1],
    "gtceu:desulfurizer": [2, 0, 3, 0, 1, 1],
    "gtceu:digestion_tank": [2, 0, 3, 0, 1, 1],
    "gtceu:dimensional_focus_engraving_array": [2, 1, 3, 4, 1, 0],
    "gtceu:dimensionally_transcendent_dirt_forge": [0, 0, 0, 0, 0, 0],
    "gtceu:dimensionally_transcendent_mixer": [2, 1, 3, 4, 1, 1],
    "gtceu:dimensionally_transcendent_plasma_forge": [2, 1, 3, 4, 0, 1],
    "gtceu:dimensionally_transcendent_steam_boiler": [0, 0, 0, 0, 0, 0],
    "gtceu:dimensionally_transcendent_steam_oven": [0, 0, 0, 0, 0, 0],
    "gtceu:disassembly": [1, 0, 3, 0, 0, 0],
    "gtceu:dissolving_tank": [2, 0, 3, 0, 1, 1],
    "gtceu:distillation_tower": [2, 0, 3, 0, 0, 0],
    "gtceu:door_of_create": [1, 0, 3, 0, 0, 0],
    "gtceu:dragon_egg_copier": [2, 0, 3, 0, 1, 1],
    "gtceu:dyson_sphere": [2, 0, 3, 0, 1, 0],
    "gtceu:electric_blast_furnace": [2, 0, 3, 0, 1, 0],
    "gtceu:electric_implosion_compressor": [2, 0, 3, 0, 1, 1],
    "gtceu:element_copying": [2, 1, 3, 4, 0, 1],
    "gtceu:engraving_laser_plant": [2, 0, 3, 0, 1, 1],
    "gtceu:ev_fluid_drilling_rig": [2, 0, 3, 0, 0, 0],
    "gtceu:ev_large_miner": [2, 0, 3, 0, 0, 0],
    "gtceu:evaporation_plant": [2, 0, 3, 0, 0, 0],
    "gtceu:extreme_combustion_engine": [0, 0, 0, 0, 1, 0],
    "gtceu:eye_of_harmony": [0, 0, 0, 0, 0, 0],
    "gtceu:field_extruder_factory": [2, 1, 3, 4, 1, 1],
    "gtceu:fishing_ground": [2, 0, 3, 0, 1, 1],
    "gtceu:fission_reactor": [2, 0, 3, 0, 1, 0],
    "gtceu:flotation_cell_regulator": [2, 0, 3, 0, 1, 1],
    "gtceu:gas_large_turbine": [0, 0, 0, 0, 1, 0],
    "gtceu:gas_mega_turbine": [0, 0, 0, 0, 1, 0],
    "gtceu:generator_array": [0, 0, 0, 0, 1, 0],
    "gtceu:gravitation_shockburst": [0, 1, 0, 4, 0, 1],
    "gtceu:greenhouse": [2, 0, 3, 0, 1, 0],
    "gtceu:heat_exchanger": [0, 0, 0, 0, 1, 0],
    "gtceu:high_performance_computation_array": [2, 0, 3, 0, 1, 0],
    "gtceu:holy_separator": [2, 1, 3, 4, 1, 1],
    "gtceu:huge_incubator": [2, 1, 3, 4, 1, 1],
    "gtceu:hv_fluid_drilling_rig": [2, 0, 3, 0, 0, 0],
    "gtceu:hyper_reactor": [0, 0, 0, 0, 1, 0],
    "gtceu:implosion_compressor": [2, 0, 3, 0, 1, 0],
    "gtceu:incubator": [2, 0, 3, 0, 1, 0],
    "gtceu:integrated_ore_processor": [2, 0, 3, 0, 1, 1],
    "gtceu:isa_mill": [2, 0, 3, 0, 1, 0],
    "gtceu:iv_large_miner": [2, 0, 3, 0, 0, 0],
    "gtceu:large_arc_smelter": [2, 0, 3, 0, 1, 1],
    "gtceu:large_assembler": [2, 0, 3, 0, 1, 1],
    "gtceu:large_autoclave": [2, 0, 3, 0, 1, 1],
    "gtceu:large_block_conversion_room": [2, 0, 3, 0, 1, 0],
    "gtceu:large_brewer": [2, 0, 3, 0, 1, 1],
    "gtceu:large_centrifuge": [2, 0, 3, 0, 1, 1],
    "gtceu:large_chemical_bath": [2, 0, 3, 0, 1, 1],
    "gtceu:large_chemical_plant": [2, 1, 3, 4, 1, 1],
    "gtceu:large_chemical_reactor": [2, 0, 3, 0, 1, 0],
    "gtceu:large_circuit_assembler": [1, 0, 3, 0, 1, 1],
    "gtceu:large_combustion_engine": [0, 0, 0, 0, 1, 0],
    "gtceu:large_cracker": [2, 0, 3, 0, 1, 1],
    "gtceu:large_cutter": [2, 0, 3, 0, 1, 1],
    "gtceu:large_distillery": [2, 0, 3, 0, 1, 1],
    "gtceu:large_electrolyzer": [2, 0, 3, 0, 1, 1],
    "gtceu:large_electromagnet": [2, 0, 3, 0, 1, 1],
    "gtceu:large_engraving_laser": [2, 0, 3, 0, 1, 1],
    "gtceu:large_extractor": [2, 0, 3, 0, 1, 1],
    "gtceu:large_extruder": [2, 0, 3, 0, 1, 1],
    "gtceu:large_fragment_world_collection_machine": [1, 0, 3, 0, 0, 0],
    "gtceu:large_gas_collector": [2, 0, 3, 0, 1, 0],
    "gtceu:large_greenhouse": [2, 0, 3, 0, 1, 1],
    "gtceu:large_incubator": [2, 0, 3, 0, 1, 1],
    "gtceu:large_maceration_tower": [2, 0, 3, 0, 1, 1],
    "gtceu:large_material_press": [2, 0, 3, 0, 1, 1],
    "gtceu:large_mixer": [2, 0, 3, 0, 1, 1],
    "gtceu:large_naquadah_reactor": [0, 0, 0, 0, 1, 0],
    "gtceu:large_packer": [2, 0, 3, 0, 1, 1],
    "gtceu:large_pyrolyse_oven": [2, 0, 3, 0, 1, 1],
    "gtceu:large_recycler": [2, 0, 3, 0, 1, 0],
    "gtceu:large_rock_crusher": [2, 0, 3, 0, 1, 1],
    "gtceu:large_semi_fluid_generator": [0, 0, 0, 0, 1, 0],
    "gtceu:large_sifting_funnel": [2, 0, 3, 0, 1, 1],
    "gtceu:large_solidifier": [2, 0, 3, 0, 1, 1],
    "gtceu:large_steam_bath": [0, 0, 0, 0, 0, 0],
    "gtceu:large_steam_centrifuge": [0, 0, 0, 0, 0, 0],
    "gtceu:large_steam_circuit_assembler": [0, 0, 0, 0, 0, 0],
    "gtceu:large_steam_macerator": [0, 0, 0, 0, 0, 0],
    "gtceu:large_steam_mixer": [0, 0, 0, 0, 0, 0],
    "gtceu:large_steam_ore_washer": [0, 0, 0, 0, 0, 0],
    "gtceu:large_steam_thermal_centrifuge": [0, 0, 0, 0, 0, 0],
    "gtceu:large_void_miner": [2, 0, 3, 0, 1, 0],
    "gtceu:large_wiremill": [2, 0, 3, 0, 1, 1],
    "gtceu:lava_furnace": [2, 0, 3, 0, 0, 0],
    "gtceu:luv_compressed_fusion_reactor": [2, 2, 7, 6, 0, 1],
    "gtceu:luv_fusion_reactor": [2, 0, 8, 0, 0, 0],
    "gtceu:luv_large_miner": [2, 0, 3, 0, 0, 0],
    "gtceu:mage_assembler": [2, 1, 3, 4, 1, 1],
    "gtceu:magic_manufacturer": [2, 0, 3, 0, 1, 0],
    "gtceu:mass_fabricator": [16, 0, 3, 0, 1, 1],
    "gtceu:matter_fabricator": [2, 1, 3, 4, 1, 1],
    "gtceu:mega_alloy_blast_smelter": [2, 0, 3, 0, 1, 1],
    "gtceu:mega_blast_furnace": [2, 0, 3, 0, 1, 1],
    "gtceu:mega_canner": [2, 1, 3, 4, 1, 1],
    "gtceu:mega_distillery": [2, 1, 3, 4, 1, 1],
    "gtceu:mega_extractor": [2, 1, 3, 4, 1, 0],
    "gtceu:mega_fluid_heater": [2, 1, 3, 4, 1, 0],
    "gtceu:mega_presser": [2, 1, 3, 4, 1, 0],
    "gtceu:mega_vacuum_freezer": [2, 0, 3, 0, 1, 1],
    "gtceu:mega_wiremill": [2, 1, 3, 4, 1, 0],
    "gtceu:mixed_plant": [2, 0, 3, 0, 1, 0],
    "gtceu:molecular_assembler_matrix": [0, 0, 0, 0, 0, 0],
    "gtceu:multi_smelter": [2, 0, 3, 0, 1, 0],
    "gtceu:mv_fluid_drilling_rig": [2, 0, 3, 0, 0, 0],
    "gtceu:nano_core": [0, 2, 0, 4, 0, 0],
    "gtceu:nano_forge_1": [0, 2, 0, 4, 0, 0],
    "gtceu:nano_forge_2": [0, 2, 0, 4, 0, 0],
    "gtceu:nano_forge_3": [0, 2, 0, 4, 0, 0],
    "gtceu:network_switch": [2, 0, 3, 0, 1, 0],
    "gtceu:neutron_activator": [0, 0, 0, 0, 1, 1],
    "gtceu:pcb_factory": [2, 1, 3, 4, 1, 1],
    "gtceu:petrochemical_plant": [2, 0, 3, 0, 1, 1],
    "gtceu:plasma_condenser": [2, 0, 3, 0, 1, 0],
    "gtceu:plasma_large_turbine": [0, 0, 0, 0, 1, 0],
    "gtceu:plasma_mega_turbine": [0, 0, 0, 0, 1, 0],
    "gtceu:power_substation": [2, 2, 2, 4, 1, 0],
    "gtceu:precision_assembler": [2, 0, 3, 0, 1, 1],
    "gtceu:primitive_blast_furnace": [0, 0, 0, 0, 0, 0],
    "gtceu:processing_plant": [2, 0, 3, 0, 1, 0],
    "gtceu:pyrolyse_oven": [2, 0, 3, 0, 1, 0],
    "gtceu:qft": [2, 1, 3, 4, 0, 1],
    "gtceu:rare_earth_centrifugal": [2, 0, 3, 0, 1, 1],
    "gtceu:research_station": [2, 0, 3, 0, 1, 0],
    "gtceu:resource_collection": [2, 0, 3, 0, 0, 0],
    "gtceu:rocket_large_turbine": [0, 0, 0, 0, 1, 0],
    "gtceu:rocket_mega_turbine": [0, 0, 0, 0, 1, 0],
    "gtceu:separated_plant": [2, 0, 3, 0, 1, 0],
    "gtceu:simulation_machine": [0, 0, 0, 0, 0, 0],
    "gtceu:slaughterhouse": [2, 0, 3, 0, 1, 0],
    "gtceu:space_cosmic_probe_receivers": [2, 4, 3, 4, 1, 1],
    "gtceu:space_elevator": [1, 0, 3, 0, 1, 0],
    "gtceu:space_probe_surface_reception": [2, 0, 3, 0, 1, 0],
    "gtceu:sps_crafting": [2, 0, 3, 0, 1, 0],
    "gtceu:star_ultimate_material_forge_factory": [2, 1, 3, 4, 0, 0],
    "gtceu:steam_bath": [0, 0, 0, 0, 0, 0],
    "gtceu:steam_foundry": [0, 0, 0, 0, 0, 0],
    "gtceu:steam_grinder": [0, 0, 0, 0, 0, 0],
    "gtceu:steam_large_turbine": [0, 0, 0, 0, 1, 0],
    "gtceu:steam_mega_turbine": [0, 0, 0, 0, 1, 0],
    "gtceu:steam_mixer": [0, 0, 0, 0, 0, 0],
    "gtceu:steam_ore_washer": [0, 0, 0, 0, 0, 0],
    "gtceu:steam_oven": [0, 0, 0, 0, 0, 0],
    "gtceu:steam_piston_hammer": [0, 0, 0, 0, 0, 0],
    "gtceu:steam_pressor": [0, 0, 0, 0, 0, 0],
    "gtceu:steel_large_boiler": [0, 0, 0, 0, 1, 0],
    "gtceu:steel_multiblock_tank": [0, 0, 0, 0, 0, 0],
    "gtceu:stellar_forge": [2, 0, 3, 0, 1, 0],
    "gtceu:super_blast_smelter": [2, 1, 3, 4, 1, 1],
    "gtceu:super_computation": [2, 0, 3, 0, 1, 0],
    "gtceu:super_particle_collider": [2, 1, 3, 4, 1, 1],
    "gtceu:superconducting_electromagnetism": [2, 1, 3, 4, 1, 1],
    "gtceu:supercritical_mega_steam_turbine": [0, 0, 0, 0, 1, 0],
    "gtceu:supercritical_steam_turbine": [0, 0, 0, 0, 1, 0],
    "gtceu:suprachronal_assembly_line": [2, 1, 3, 4, 0, 1],
    "gtceu:suprachronal_assembly_line_module": [2, 1, 3, 4, 0, 0],
    "gtceu:titanium_large_boiler": [0, 0, 0, 0, 1, 0],
    "gtceu:tungstensteel_large_boiler": [0, 0, 0, 0, 1, 0],
    "gtceu:uev_compressed_fusion_reactor": [2, 2, 19, 13, 0, 1],
    "gtceu:uev_fusion_reactor": [2, 0, 21, 0, 0, 0],
    "gtceu:uhv_compressed_fusion_reactor": [2, 2, 18, 12, 0, 1],
    "gtceu:uhv_fusion_reactor": [2, 0, 20, 0, 0, 0],
    "gtceu:uv_compressed_fusion_reactor": [2, 2, 17, 11, 0, 1],
    "gtceu:uv_fusion_reactor": [2, 0, 23, 0, 0, 0],
    "gtceu:vacuum_drying_furnace": [2, 0, 3, 0, 1, 0],
    "gtceu:vacuum_freezer": [2, 0, 3, 0, 1, 0],
    "gtceu:void_fluid_drilling_rig": [2, 0, 3, 0, 1, 0],
    "gtceu:void_miner": [2, 0, 3, 0, 1, 0],
    "gtceu:weather_control": [1, 0, 3, 0, 0, 0],
    "gtceu:wood_distillation": [2, 0, 3, 0, 1, 1],
    "gtceu:wooden_multiblock_tank": [0, 0, 0, 0, 0, 0],
    "gtceu:zpm_compressed_fusion_reactor": [2, 2, 16, 10, 0, 1],
    "gtceu:zpm_fluid_drilling_rig": [2, 0, 3, 0, 0, 0],
    "gtceu:zpm_fusion_reactor": [2, 0, 22, 0, 0, 0],
    "gtladditions:antientropy_condensation_center": [0, 2, 0, 4, 0, 1],
    "gtladditions:apocalyptic_quantum_warp_matrix": [0, 0, 0, 0, 0, 0],
    "gtladditions:apocalyptic_torsion_quantum_matrix": [0, 0, 0, 0, 1, 1],
    "gtladditions:arcane_cache_vault": [2, 1, 3, 4, 1, 0],
    "gtladditions:arcanic_armillary": [0, 0, 0, 0, 0, 0],
    "gtladditions:arcanic_astrograph": [0, 0, 0, 0, 0, 0],
    "gtladditions:astral_convergence_nexus": [2, 1, 3, 4, 0, 0],
    "gtladditions:atomic_transmutation_core": [2, 1, 3, 4, 1, 0],
    "gtladditions:biological_simulation_laboratory": [2, 1, 3, 15, 0, 0],
    "gtladditions:biosphere_iii": [2, 2, 3, 14, 0, 0],
    "gtladditions:dimension_focus_infinity_crafting_array": [0, 1, 0, 4, 0, 0],
    "gtladditions:dimensionally_transcendent_chemical_plant": [2, 1, 3, 4, 1, 0],
    "gtladditions:draconic_collapse_core": [0, 2, 0, 4, 0, 0],
    "gtladditions:exotic_chemical_complex": [0, 0, 0, 0, 1, 0],
    "gtladditions:forge_of_the_antichrist": [0, 0, 0, 0, 0, 0],
    "gtladditions:fuxi_bagua_heaven_forging_furnace": [0, 2, 0, 4, 0, 1],
    "gtladditions:garden_of_hermes": [0, 0, 0, 0, 1, 0],
    "gtladditions:heart_of_the_cosmos": [0, 0, 0, 0, 0, 0],
    "gtladditions:heart_of_the_universe": [0, 0, 0, 0, 0, 0],
    "gtladditions:helioflare_power_forge": [0, 0, 0, 0, 0, 0],
    "gtladditions:heliofluix_melting_core": [0, 0, 0, 0, 0, 0],
    "gtladditions:heliofusion_exoticizer": [0, 0, 0, 0, 0, 0],
    "gtladditions:heliophase_leyline_crystallizer": [0, 0, 0, 0, 0, 0],
    "gtladditions:heliothermal_plasma_fabricator": [0, 0, 0, 0, 0, 0],
    "gtladditions:inferno_cleft_smelting_vault": [2, 1, 3, 4, 0, 0],
    "gtladditions:light_hunter_space_station": [1, 0, 3, 0, 0, 0],
    "gtladditions:lucid_etchdreamer": [2, 1, 3, 4, 1, 0],
    "gtladditions:macro_atomic_resonant_fragment_stripper": [2, 1, 3, 4, 0, 0],
    "gtladditions:nebula_reaper": [2, 1, 3, 4, 0, 0],
    "gtladditions:nexus_satellite_factory_mk1": [2, 1, 3, 4, 1, 0],
    "gtladditions:nexus_satellite_factory_mk2": [2, 1, 3, 4, 1, 0],
    "gtladditions:nexus_satellite_factory_mk3": [2, 1, 3, 4, 1, 0],
    "gtladditions:nexus_satellite_factory_mk4": [2, 1, 3, 4, 1, 0],
    "gtladditions:planetary_ionisation_convergence_tower": [0, 0, 0, 0, 0, 0],
    "gtladditions:primordial_evolution_nexus": [2, 1, 3, 4, 0, 0],
    "gtladditions:quantum_syphon_matrix": [2, 1, 3, 4, 1, 1],
    "gtladditions:skeleton_shift_rift_engine": [2, 1, 3, 4, 0, 0],
    "gtladditions:space_elevator_mkii": [1, 0, 3, 0, 1, 0],
    "gtladditions:space_infinity_integrated_ore_processor": [0, 2, 0, 4, 0, 0],
    "gtladditions:space_scaling_instrument": [2, 1, 3, 4, 1, 0],
    "gtladditions:spacetime_stasis_device": [1, 0, 3, 0, 0, 0],
    "gtladditions:subatomic_transmutatioon_core": [1, 0, 3, 0, 0, 0],
    "gtladditions:suprachronal_assembly_resonatic_circuit_assembly_module": [2, 1, 3, 4, 0, 0],
    "gtladditions:supratemporal_boosting_engine": [1, 0, 3, 0, 0, 0],
    "gtladditions:taixu_turbid_array": [0, 2, 0, 4, 0, 0],
    "gtladditions:time_space_distorter": [2, 0, 3, 0, 0, 0],
    "gtladditions:titan_crip_earthbore": [2, 0, 3, 0, 1, 0]
  };

  // core/engine/fastSimplex.ts
  var DEFAULT_PRECISION = 1e-8;
  var DEFAULT_MAX_PIVOTS = 8192;
  function pivot(tableau, row, col) {
    const mat = tableau.matrix;
    const w = tableau.width;
    const h = tableau.height;
    const rOff = row * w;
    const quotient = mat[rOff + col];
    const invQ = 1 / quotient;
    const leaving = tableau.variableAtPosition[w + row];
    const entering = tableau.variableAtPosition[col];
    tableau.variableAtPosition[w + row] = entering;
    tableau.variableAtPosition[col] = leaving;
    tableau.positionOfVariable[leaving] = col;
    tableau.positionOfVariable[entering] = w + row;
    const nz = tableau.nzCols;
    let nzCount = 0;
    for (let c = 0; c < w; c++) {
      const val = mat[rOff + c];
      if (val > 1e-16 || val < -1e-16) {
        mat[rOff + c] = val / quotient;
        nz[nzCount++] = c;
      } else {
        mat[rOff + c] = 0;
      }
    }
    mat[rOff + col] = invQ;
    for (let r = 0, off = 0; r < h; r++, off += w) {
      if (r === row) continue;
      const coef = mat[off + col];
      if (coef > 1e-16 || coef < -1e-16) {
        for (let i = 0; i < nzCount; i++) {
          const c = nz[i];
          mat[off + c] -= coef * mat[rOff + c];
        }
        mat[off + col] = -coef * invQ;
      }
    }
  }
  function hasCycle(history, tableau, row, col) {
    history.push(tableau.variableAtPosition[tableau.width + row], tableau.variableAtPosition[col]);
    const pairs = history.length >> 1;
    const maxLen = pairs >> 1;
    for (let length = 6; length <= maxLen; length++) {
      let cycle = true;
      const stride = length << 1;
      for (let i = 0; i < length; i++) {
        const idx = pairs - 1 - i << 1;
        if (history[idx] !== history[idx - stride] || history[idx + 1] !== history[idx - stride + 1]) {
          cycle = false;
          break;
        }
      }
      if (cycle) return true;
    }
    return false;
  }
  function roundToPrecision(num, precision) {
    const rounding = Math.round(1 / precision);
    return Math.round((num + Number.EPSILON) * rounding) / rounding;
  }
  function phase2(tableau, precision, maxPivots, checkCycles) {
    const mat = tableau.matrix;
    const w = tableau.width;
    const h = tableau.height;
    const history = [];
    for (let iter = 0; iter < maxPivots; iter++) {
      let col = 0;
      let bestRc = precision;
      for (let c = 1; c < w; c++) {
        const rc = mat[c];
        if (rc > bestRc) {
          bestRc = rc;
          col = c;
        }
      }
      if (col === 0) return ["optimal", mat[0]];
      let row = 0;
      let minRatio = Infinity;
      for (let r = 1, off = w; r < h; r++, off += w) {
        const val = mat[off + col];
        if (val <= precision) continue;
        const ratio = mat[off] / val;
        if (ratio < minRatio) {
          row = r;
          minRatio = ratio;
          if (ratio <= precision) break;
        }
      }
      if (row === 0) return ["unbounded", col];
      if (checkCycles && hasCycle(history, tableau, row, col)) return ["cycled", NaN];
      pivot(tableau, row, col);
    }
    return ["cycled", NaN];
  }
  function phase1(tableau, precision, maxPivots, checkCycles) {
    const mat = tableau.matrix;
    const w = tableau.width;
    const h = tableau.height;
    const history = [];
    for (let iter = 0; iter < maxPivots; iter++) {
      let row = 0;
      let minRhs = -precision;
      for (let r = 1, off = w; r < h; r++, off += w) {
        const val = mat[off];
        if (val < minRhs) {
          minRhs = val;
          row = r;
        }
      }
      if (row === 0) return phase2(tableau, precision, maxPivots, checkCycles);
      const rOff = row * w;
      let col = 0;
      let maxRatio = -Infinity;
      for (let c = 1; c < w; c++) {
        const coef = mat[rOff + c];
        if (coef < -precision) {
          const ratio = -mat[c] / coef;
          if (ratio > maxRatio) {
            maxRatio = ratio;
            col = c;
          }
        }
      }
      if (col === 0) return ["infeasible", NaN];
      if (checkCycles && hasCycle(history, tableau, row, col)) return ["cycled", NaN];
      pivot(tableau, row, col);
    }
    return ["cycled", NaN];
  }
  var kernel;
  function installKernel(fn) {
    kernel = typeof fn === "function" ? fn : void 0;
  }
  function solve(model, options) {
    const sign = model.direction === "maximize" ? 1 : -1;
    const precision = options?.precision ?? DEFAULT_PRECISION;
    const maxPivots = options?.maxPivots ?? DEFAULT_MAX_PIVOTS;
    const checkCycles = options?.checkCycles ?? false;
    const includeZero = options?.includeZeroVariables ?? false;
    const varNames = [];
    const varCols = [];
    for (const [name, col] of model.variables) {
      varNames.push(name);
      varCols.push(col);
    }
    const boundsMap = /* @__PURE__ */ new Map();
    let numConstraints = 1;
    for (const [key2, c] of model.constraints) {
      let b = boundsMap.get(key2);
      if (!b) {
        b = { row: 0, lower: -Infinity, upper: Infinity };
        boundsMap.set(key2, b);
      }
      const lo = c.equal ?? c.min ?? -Infinity;
      const hi = c.equal ?? c.max ?? Infinity;
      if (lo > b.lower) b.lower = lo;
      if (hi < b.upper) b.upper = hi;
    }
    for (const b of boundsMap.values()) {
      b.row = numConstraints;
      numConstraints += (Number.isFinite(b.lower) ? 1 : 0) + (Number.isFinite(b.upper) ? 1 : 0);
    }
    const width = varNames.length + 1;
    const height = numConstraints;
    const useKernel = kernel && !checkCycles && width > 1 && height > 1 && width * height >= 4096 && width * height <= 16e6 && maxPivots <= DEFAULT_MAX_PIVOTS;
    const sparse = [width, height, precision, maxPivots];
    const mat = new Float64Array(useKernel ? 0 : width * height);
    const put = (index, value) => {
      if (useKernel) sparse.push(index, value);
      else mat[index] = value;
    };
    const obj = model.objective;
    for (let c = 1; c < width; c++) {
      for (const [cKey, coef] of varCols[c - 1]) {
        if (cKey === obj) put(c, sign * coef);
        const b = boundsMap.get(cKey);
        if (b !== void 0) {
          if (Number.isFinite(b.upper)) {
            put(b.row * width + c, coef);
            if (Number.isFinite(b.lower)) put((b.row + 1) * width + c, -coef);
          } else if (Number.isFinite(b.lower)) {
            put(b.row * width + c, -coef);
          }
        }
      }
    }
    for (const b of boundsMap.values()) {
      if (Number.isFinite(b.upper)) {
        put(b.row * width, b.upper);
        if (Number.isFinite(b.lower)) put((b.row + 1) * width, -b.lower);
      } else if (Number.isFinite(b.lower)) {
        put(b.row * width, -b.lower);
      }
    }
    if (useKernel) {
      try {
        const raw = kernel(JSON.stringify(sparse));
        if (raw === "cycled" || raw === "infeasible") return { status: raw, result: NaN, variables: [] };
        if (raw.startsWith("unbounded:")) {
          const vi = Number(raw.slice(10)) - 1;
          return {
            status: "unbounded",
            result: sign * Infinity,
            variables: vi >= 0 ? [[varNames[vi], Infinity]] : []
          };
        }
        const data = JSON.parse(raw);
        const values = new Float64Array(width);
        for (let i = 1; i < data.length; i += 2) values[data[i]] = data[i + 1];
        return optimal(data[0], (c) => values[c]);
      } catch (error) {
        kernel = void 0;
        console.warn("[GTL Planner] simplex fallback", String(error));
        return solve(model, options);
      }
    }
    function optimal(raw, value) {
      const variables = [];
      for (let i = 0; i < varNames.length; i++) {
        const val = value(i + 1);
        if (val > precision) variables.push([varNames[i], roundToPrecision(val, precision)]);
        else if (includeZero) variables.push([varNames[i], 0]);
      }
      return { status: "optimal", result: -sign * roundToPrecision(raw, precision), variables };
    }
    const numVars = width + height;
    const posOfVar = new Int32Array(numVars);
    const varAtPos = new Int32Array(numVars);
    for (let i = 0; i < numVars; i++) {
      posOfVar[i] = i;
      varAtPos[i] = i;
    }
    const tableau = {
      matrix: mat,
      width,
      height,
      positionOfVariable: posOfVar,
      variableAtPosition: varAtPos,
      nzCols: new Int32Array(width)
    };
    const [status, result] = phase1(tableau, precision, maxPivots, checkCycles);
    if (status === "optimal") {
      return optimal(result, (c) => {
        const r = posOfVar[c] - width;
        return r >= 0 ? mat[r * width] : 0;
      });
    }
    if (status === "unbounded") {
      const vi = varAtPos[result] - 1;
      return {
        status: "unbounded",
        result: sign * Infinity,
        variables: vi >= 0 && vi < varNames.length ? [[varNames[vi], Infinity]] : []
      };
    }
    return { status, result: NaN, variables: [] };
  }

  // core/engine/hatches.ts
  var TIER_MAP = {
    ulv: 0,
    lv: 1,
    mv: 2,
    hv: 3,
    ev: 4,
    iv: 5,
    luv: 6,
    zpm: 7,
    uv: 8,
    uhv: 9,
    uev: 10,
    uiv: 11,
    uxv: 12,
    opv: 13,
    max: 14
  };
  var TIER_KEYS = [
    "ulv",
    "lv",
    "mv",
    "hv",
    "ev",
    "iv",
    "luv",
    "zpm",
    "uv",
    "uhv",
    "uev",
    "uiv",
    "uxv",
    "opv",
    "max"
  ];
  var MAINT_ORDER = [
    "gtceu:maintenance_hatch",
    "gtceu:configurable_maintenance_hatch",
    "gtceu:auto_maintenance_hatch",
    "gtceu:auto_configuration_maintenance_hatch",
    "gtceu:cleaning_maintenance_hatch",
    "gtceu:cleaning_configuration_maintenance_hatch",
    "gtceu:cleaning_gravity_configuration_maintenance_hatch",
    "gtceu:sterile_cleaning_maintenance_hatch",
    "gtceu:sterile_configuration_cleaning_maintenance_hatch",
    "gtceu:sterile_cleaning_gravity_configuration_maintenance_hatch",
    "gtceu:law_cleaning_maintenance_hatch",
    "gtceu:law_configuration_cleaning_maintenance_hatch",
    "gtceu:law_cleaning_gravity_configuration_maintenance_hatch"
  ];
  var cache = /* @__PURE__ */ new WeakMap();
  function parseHatchOption(id, name) {
    const local = id.includes(":") ? id.slice(id.indexOf(":") + 1) : id;
    if (local.includes("maintenance_hatch")) {
      const orderIdx = MAINT_ORDER.indexOf(id);
      return {
        id,
        name,
        category: "maintenance",
        tier: orderIdx >= 0 ? orderIdx : 99,
        tierName: "",
        amps: 0,
        wireless: false
      };
    }
    if (local.includes("laser_target_hatch")) {
      const m = local.match(/^([a-z]+)_(\d+)a_(?:wireless_)?laser_target_hatch$/);
      if (!m || !(m[1] in TIER_MAP)) return null;
      const tier = TIER_MAP[m[1]];
      return {
        id,
        name,
        category: "laser",
        tier,
        tierName: VOLTAGE_TIERS[tier]?.name ?? m[1].toUpperCase(),
        amps: Number(m[2]),
        wireless: local.includes("wireless") || id.startsWith("gtmthings:")
      };
    }
    if (local.includes("energy_input_hatch") || local.includes("substation_input_hatch")) {
      let tierStr = "";
      let amps = 2;
      let m = local.match(/^([a-z]+)_energy_input_hatch(?:_(\d+)a)?$/);
      if (m) {
        tierStr = m[1];
        amps = m[2] ? Number(m[2]) : 2;
      } else if (m = local.match(/^([a-z]+)_substation_input_hatch_(\d+)a$/)) {
        tierStr = m[1];
        amps = Number(m[2]);
      } else if (m = local.match(/^([a-z]+)_(\d+)a_wireless_energy_input_hatch$/)) {
        tierStr = m[1];
        amps = Number(m[2]);
      } else {
        return null;
      }
      if (!(tierStr in TIER_MAP)) return null;
      const tier = TIER_MAP[tierStr];
      return {
        id,
        name,
        category: "energy",
        tier,
        tierName: VOLTAGE_TIERS[tier]?.name ?? tierStr.toUpperCase(),
        amps,
        wireless: local.includes("wireless") || id.startsWith("gtmthings:")
      };
    }
    return null;
  }
  function getHatchCatalog(catalog) {
    const hit = cache.get(catalog);
    if (hit) return hit;
    const energy = [];
    const laser2 = [];
    const maintenance = [];
    const byId = /* @__PURE__ */ new Map();
    for (const id in catalog.items) {
      if (!id.includes("energy_input_hatch") && !id.includes("substation_input_hatch") && !id.includes("laser_target_hatch") && !id.includes("maintenance_hatch")) {
        continue;
      }
      const item = catalog.items[id];
      const opt = parseHatchOption(id, item.n || id);
      if (!opt) continue;
      byId.set(id, opt);
      if (opt.category === "energy") energy.push(opt);
      else if (opt.category === "laser") laser2.push(opt);
      else maintenance.push(opt);
    }
    energy.sort((a, b) => {
      if (a.wireless !== b.wireless) return a.wireless ? 1 : -1;
      if (a.tier !== b.tier) return a.tier - b.tier;
      if (a.amps !== b.amps) return a.amps - b.amps;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
    laser2.sort((a, b) => {
      if (a.wireless !== b.wireless) return a.wireless ? 1 : -1;
      if (a.tier !== b.tier) return a.tier - b.tier;
      if (a.amps !== b.amps) return a.amps - b.amps;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
    maintenance.sort((a, b) => a.tier - b.tier || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const res = { energy, laser: laser2, maintenance, byId };
    cache.set(catalog, res);
    return res;
  }
  var DEFAULT_COIL_COUNTS = {
    "gtceu:electric_blast_furnace": 16,
    "gtceu:cracker": 16,
    "gtceu:large_pyrolyse_oven": 72,
    "gtceu:large_cracker": 84,
    "gtceu:alloy_blast_smelter": 16,
    "gtceu:vacuum_drying_furnace": 16,
    "gtceu:pyrolyse_oven": 9,
    "gtceu:multi_smelter": 8,
    "gtceu:chemical_plant": 27,
    "gtceu:large_chemical_plant": 27,
    "gtceu:petrochemical_plant": 27,
    "gtceu:mega_blast_furnace": 192,
    "gtceu:mega_alloy_blast_smelter": 192,
    "gtceu:advanced_multi_smelter": 16
  };
  function defaultCoilCount(machine) {
    if (!machine?.supportsCoil) return 0;
    return DEFAULT_COIL_COUNTS[machine.id] ?? 16;
  }
  function isConfigurableMaintenance(id) {
    return !!id && (id.includes("configurable_") || id.includes("configuration_"));
  }
  function normalizeHatchSlots(slots) {
    if (!Array.isArray(slots) || !slots.length) return [];
    const merged = /* @__PURE__ */ new Map();
    for (const s of slots) {
      if (!s || typeof s.id !== "string" || !s.id) continue;
      const qty = Math.floor(Number(s.count) || 0);
      if (qty <= 0) continue;
      merged.set(s.id, (merged.get(s.id) ?? 0) + qty);
    }
    return [...merged.entries()].map(([id, count]) => ({ id, count }));
  }
  function getConfiguredHatches(cfg, cat) {
    const arr = cat === "energy" ? cfg.energyHatches : cfg.laserHatches;
    if (Array.isArray(arr) && arr.length > 0) return normalizeHatchSlots(arr);
    const id = cat === "energy" ? cfg.energyHatchId : cfg.laserHatchId;
    const count = cat === "energy" ? cfg.energyHatchCount : cfg.laserHatchCount;
    if (id && (count ?? 0) > 0) return [{ id, count: Math.floor(count) }];
    return [];
  }
  function getLinkedHatches(cfg, cat) {
    const arr = cat === "energy" ? cfg.energyLinkedHatches : cfg.laserLinkedHatches;
    if (Array.isArray(arr) && arr.length > 0) return normalizeHatchSlots(arr);
    const src = cat === "energy" ? cfg.energyLinked : cfg.laserLinked;
    if (src?.id && src.count > 0) return [{ id: src.id, count: Math.floor(src.count) }];
    return [];
  }
  function buildHatchPatch(cat, rawSlots) {
    const slots = normalizeHatchSlots(rawSlots);
    const total = slots.reduce((s, x) => s + x.count, 0);
    if (cat === "energy") {
      if (!slots.length) return { energyHatchId: null, energyHatchCount: 0, energyHatches: null };
      if (slots.length === 1) return { energyHatchId: slots[0].id, energyHatchCount: slots[0].count, energyHatches: null };
      return { energyHatchId: slots[0].id, energyHatchCount: total, energyHatches: slots };
    }
    if (!slots.length) return { laserHatchId: null, laserHatchCount: 0, laserHatches: null };
    if (slots.length === 1) return { laserHatchId: slots[0].id, laserHatchCount: slots[0].count, laserHatches: null };
    return { laserHatchId: slots[0].id, laserHatchCount: total, laserHatches: slots };
  }
  function buildLinkedPatch(cat, rawSlots) {
    const slots = rawSlots ? normalizeHatchSlots(rawSlots) : [];
    if (cat === "energy") {
      if (!slots.length) return { energyLinked: null, energyLinkedHatches: null };
      if (slots.length === 1) return { energyLinked: { id: slots[0].id, count: slots[0].count }, energyLinkedHatches: null };
      return { energyLinked: null, energyLinkedHatches: slots };
    }
    if (!slots.length) return { laserLinked: null, laserLinkedHatches: null };
    if (slots.length === 1) return { laserLinked: { id: slots[0].id, count: slots[0].count }, laserLinkedHatches: null };
    return { laserLinked: null, laserLinkedHatches: slots };
  }
  function sameHatchSlots(a, b) {
    const na = normalizeHatchSlots(a);
    const nb = normalizeHatchSlots(b);
    if (na.length !== nb.length) return false;
    const mb = new Map(nb.map((x) => [x.id, x.count]));
    return na.every((x) => mb.get(x.id) === x.count);
  }
  function linkedPower(cfg) {
    let tier = -1, count = 0, amps = 0, power = 0;
    const terms = [];
    for (const cat of ["energy", "laser"]) {
      for (const { id, count: qty } of getLinkedHatches(cfg, cat)) {
        const opt = parseHatchOption(id, "");
        if (!opt || opt.category !== cat) continue;
        if (opt.tier > tier) {
          tier = opt.tier;
          count = 0;
        }
        if (opt.tier === tier) count += qty;
        amps += opt.amps * qty;
        power += VOLTAGE_TIERS[opt.tier].voltage * opt.amps * qty;
        terms.push(qty + "\xD7" + opt.tierName + " " + opt.amps + "A");
      }
    }
    return tier < 0 ? null : { tier, count: Math.min(2, count), amps, power, terms: terms.join(" + ") };
  }
  function parallelHatch(limit) {
    for (let i = 5; i < TIER_KEYS.length; i++) if (limit <= 4 ** (i - 2)) return "gtceu:" + TIER_KEYS[i] + "_parallel_hatch";
  }
  function hatchRules(m, r) {
    const row = m?.multi ? structures[m.id] : void 0;
    const [energyMax, laserMax, e, l, h] = row || [0, 0, 0, 0, 0];
    const recipeTier = Math.max(getTierForVoltage(r?.eu || 0), Number(r?.data?.euTier || 0));
    const env = r?.cond?.map((c) => c.tip).join(" ") || "";
    const clean = env.includes("\u7EDD\u5BF9\u8D85\u51C0") ? 3 : env.includes("\u65E0\u83CC") ? 2 : env.includes("\u8D85\u51C0") ? 1 : 0;
    const gravity = /无重力|强重力/.test(env);
    const min = (tier) => tier >= recipeTier ? 1 : 2;
    const allowsPart = (opt) => {
      if (opt.category === "maintenance") {
        const level = opt.id.includes("law_") ? 3 : opt.id.includes("sterile_") ? 2 : opt.id.includes("cleaning_") ? 1 : 0;
        return pools[h].has(opt.id) && level >= clean && (!gravity || opt.id.includes("gravity_"));
      }
      const energy = opt.category === "energy";
      const max = energy ? energyMax : laserMax;
      return max > 0 && pools[energy ? e : l].has(opt.id);
    };
    const allows = (opt, qty) => {
      if (opt.category === "maintenance") {
        return allowsPart(opt) && (qty ?? 1) === 1;
      }
      const energy = opt.category === "energy";
      const max = energy ? energyMax : laserMax;
      const count = qty ?? min(opt.tier);
      return pools[energy ? e : l].has(opt.id) && count <= max && count >= min(opt.tier) && opt.tier + Number(count >= 2 && !fusion(m)) >= recipeTier;
    };
    const allowsSet = (cat, items) => {
      if (!items.length) return true;
      const energy = cat === "energy";
      const max = energy ? energyMax : laserMax;
      if (max <= 0) return false;
      let total = 0, topTier = -1, topCount = 0;
      for (const { opt, count } of items) {
        if (!Number.isInteger(count) || count < 1 || opt.category !== cat || !pools[energy ? e : l].has(opt.id)) return false;
        total += count;
        if (opt.tier > topTier) {
          topTier = opt.tier;
          topCount = count;
        } else if (opt.tier === topTier) topCount += count;
      }
      if (total > max) return false;
      return topTier + Number(topCount >= 2 && !fusion(m)) >= recipeTier;
    };
    return { energyMax, laserMax, maintenanceMax: Number(!!h), recipeTier, allows, allowsPart, allowsSet, min, env };
  }
  function validParts(catalog, m, cfg, r) {
    const hc = getHatchCatalog(catalog), rules = hatchRules(m, r);
    const clear = {};
    for (const cat of ["energy", "laser"]) {
      const slots = getConfiguredHatches(cfg, cat);
      if (!slots.length) continue;
      const resolved = slots.map((s) => ({ opt: hc.byId.get(s.id), count: s.count }));
      if (resolved.some((x) => !x.opt) || !rules.allowsSet(cat, resolved)) {
        Object.assign(clear, buildHatchPatch(cat, []), buildLinkedPatch(cat, null));
      }
    }
    const mid = cfg.maintenanceHatchId, mqty = cfg.maintenanceHatchCount;
    const mopt = mid && hc.byId.get(mid);
    if (mid && (!mopt || mopt.category !== "maintenance" || !rules.allows(mopt, mqty))) {
      clear.maintenanceHatchId = null;
      clear.maintenanceHatchCount = 0;
    }
    return clear;
  }
  function suggestDefaultHatches(catalog, machine, cfg, liveCoilCount, recipe) {
    if (!machine || !machine.multi) return {};
    const hc = getHatchCatalog(catalog);
    const tier = Math.max(0, Math.min(14, Math.floor(cfg.voltageTier ?? machine.tier ?? 1)));
    const rules = hatchRules(machine, recipe);
    const patch = {
      energyHatchId: null,
      energyHatchCount: 0,
      energyHatches: null,
      laserHatchId: null,
      laserHatchCount: 0,
      laserHatches: null,
      maintenanceHatchId: null,
      maintenanceHatchCount: 0
    };
    const useLaser = rules.laserMax > 0 && (!rules.energyMax || cfg.amps >= 256);
    const max = useLaser ? rules.laserMax : rules.energyMax;
    const qty = Math.min(max, Math.max(rules.min(tier), cfg.hatchCount ?? 1));
    const find = (cat, count, amps) => {
      const rows = hc[cat].filter((o) => o.tier === tier && rules.allows(o, count));
      return rows.find((o) => o.amps === amps) || rows.find((o) => o.amps >= amps) || rows[0];
    };
    const opt = find(useLaser ? "laser" : "energy", qty, cfg.amps / qty);
    if (opt && useLaser) {
      patch.laserHatchId = opt.id;
      patch.laserHatchCount = qty;
      if (machine.id === "gtceu:qft") {
        const extra = find("energy", 1, 2);
        if (extra) {
          patch.energyHatchId = extra.id;
          patch.energyHatchCount = 1;
        }
      }
    } else if (opt) {
      patch.energyHatchId = opt.id;
      patch.energyHatchCount = qty;
    }
    const maint = hc.maintenance.find((o) => o.id === "gtceu:auto_maintenance_hatch" && rules.allows(o)) ?? hc.maintenance.find((o) => rules.allows(o));
    if (maint) {
      patch.maintenanceHatchId = maint.id;
      patch.maintenanceHatchCount = 1;
    }
    if (machine.supportsCoil && !(cfg.coilCount && cfg.coilCount > 0)) {
      const cnt = liveCoilCount && liveCoilCount > 0 ? liveCoilCount : defaultCoilCount(machine);
      if (cnt > 0) patch.coilCount = cnt;
    }
    return patch;
  }

  // core/engine/gtlPhysics.ts
  var VOLTAGE_TIERS = [
    {
      tier: 0,
      name: "ULV",
      voltage: 8,
      color: "#94a3b8",
      bgClass: "bg-slate-600/30 text-slate-200 border-slate-500/40"
    },
    {
      tier: 1,
      name: "LV",
      voltage: 32,
      color: "#cbd5e1",
      bgClass: "bg-zinc-500/25 text-zinc-200 border-zinc-400/40"
    },
    {
      tier: 2,
      name: "MV",
      voltage: 128,
      color: "#38bdf8",
      bgClass: "bg-sky-500/20 text-sky-300 border-sky-400/40"
    },
    {
      tier: 3,
      name: "HV",
      voltage: 512,
      color: "#facc15",
      bgClass: "bg-yellow-500/20 text-yellow-300 border-yellow-400/40"
    },
    {
      tier: 4,
      name: "EV",
      voltage: 2048,
      color: "#c084fc",
      bgClass: "bg-purple-500/20 text-purple-300 border-purple-400/40"
    },
    {
      tier: 5,
      name: "IV",
      voltage: 8192,
      color: "#818cf8",
      bgClass: "bg-indigo-500/20 text-indigo-300 border-indigo-400/40"
    },
    {
      tier: 6,
      name: "LuV",
      voltage: 32768,
      color: "#f472b6",
      bgClass: "bg-pink-500/20 text-pink-300 border-pink-400/40"
    },
    {
      tier: 7,
      name: "ZPM",
      voltage: 131072,
      color: "#f87171",
      bgClass: "bg-red-500/20 text-red-300 border-red-400/40"
    },
    {
      tier: 8,
      name: "UV",
      voltage: 524288,
      color: "#22d3ee",
      bgClass: "bg-cyan-500/20 text-cyan-300 border-cyan-400/40"
    },
    {
      tier: 9,
      name: "UHV",
      voltage: 2097152,
      color: "#ef4444",
      bgClass: "bg-rose-600/25 text-rose-300 border-rose-500/40"
    },
    {
      tier: 10,
      name: "UEV",
      voltage: 8388608,
      color: "#a855f7",
      bgClass: "bg-fuchsia-500/25 text-fuchsia-300 border-fuchsia-400/40"
    },
    {
      tier: 11,
      name: "UIV",
      voltage: 33554432,
      color: "#60a5fa",
      bgClass: "bg-blue-500/25 text-blue-300 border-blue-400/40"
    },
    {
      tier: 12,
      name: "UXV",
      voltage: 134217728,
      color: "#fbbf24",
      bgClass: "bg-amber-500/25 text-amber-200 border-amber-400/40"
    },
    {
      tier: 13,
      name: "OpV",
      voltage: 536870912,
      color: "#2dd4bf",
      bgClass: "bg-teal-500/25 text-teal-200 border-teal-400/40"
    },
    {
      tier: 14,
      name: "MAX",
      voltage: 2147483648,
      color: "#fb7185",
      bgClass: "bg-rose-500/30 text-rose-100 border-rose-400/60"
    }
  ];
  var GTL_COILS = [
    { index: 0, id: "cupronickel", itemId: "gtceu:cupronickel_coil_block", name: "\u767D\u94DC\u7EBF\u5708", temperature: 1800, level: 1, tier: 0 },
    { index: 1, id: "kanthal", itemId: "gtceu:kanthal_coil_block", name: "\u5EB7\u94DC\u7EBF\u5708", temperature: 2700, level: 2, tier: 1 },
    { index: 2, id: "nichrome", itemId: "gtceu:nichrome_coil_block", name: "\u954D\u94EC\u7EBF\u5708", temperature: 3600, level: 2, tier: 2 },
    { index: 3, id: "rtm_alloy", itemId: "gtceu:rtm_alloy_coil_block", name: "RTM\u5408\u91D1\u7EBF\u5708", temperature: 4500, level: 4, tier: 3 },
    { index: 4, id: "hssg", itemId: "gtceu:hssg_coil_block", name: "\u9AD8\u901F\u94A2-G\u7EBF\u5708", temperature: 5400, level: 4, tier: 4 },
    { index: 5, id: "naquadah", itemId: "gtceu:naquadah_coil_block", name: "\u7845\u5CA9\u7EBF\u5708", temperature: 7200, level: 8, tier: 5 },
    { index: 6, id: "trinium", itemId: "gtceu:trinium_coil_block", name: "\u51EF\u91D1\u7EBF\u5708", temperature: 9001, level: 8, tier: 6 },
    { index: 7, id: "tritanium", itemId: "gtceu:tritanium_coil_block", name: "\u4E09\u949B\u7EBF\u5708", temperature: 10800, level: 16, tier: 7 },
    { index: 8, id: "abyssalalloy", itemId: "kubejs:abyssalalloy_coil_block", name: "\u6E0A\u5408\u91D1\u7EBF\u5708", temperature: 12600, level: 16, tier: 8 },
    { index: 9, id: "titansteel", itemId: "kubejs:titansteel_coil_block", name: "\u6CF0\u5766\u94A2\u7EBF\u5708", temperature: 14400, level: 32, tier: 8 },
    { index: 10, id: "adamantine", itemId: "kubejs:adamantine_coil_block", name: "\u7CBE\u91D1\u7EBF\u5708", temperature: 16200, level: 32, tier: 9 },
    { index: 11, id: "naquadriatictaranium", itemId: "kubejs:naquadriatictaranium_coil_block", name: "\u7845\u5CA9\u5854\u5170\u7EBF\u5708", temperature: 18900, level: 64, tier: 9 },
    { index: 12, id: "starmetal", itemId: "kubejs:starmetal_coil_block", name: "\u661F\u4F53\u91D1\u5C5E\u7EBF\u5708", temperature: 21600, level: 64, tier: 9 },
    { index: 13, id: "infinity", itemId: "kubejs:infinity_coil_block", name: "\u65E0\u5C3D\u7EBF\u5708", temperature: 36e3, level: 128, tier: 9 },
    { index: 14, id: "hypogen", itemId: "kubejs:hypogen_coil_block", name: "\u6D77\u73C0\u73CD\u7EBF\u5708", temperature: 62e3, level: 256, tier: 9 },
    { index: 15, id: "eternity", itemId: "kubejs:eternity_coil_block", name: "\u6C38\u6052\u7EBF\u5708", temperature: 96e3, level: 512, tier: 9 },
    { index: 16, id: "uruium", itemId: "kubejs:uruium_coil_block", name: "\u8D85\u7EA7\u70ED\u5BB9\u7EBF\u5708", temperature: 273, level: 1, tier: 1 }
  ];
  var AMP_PRESETS = [
    1,
    2,
    4,
    8,
    16,
    64,
    256,
    1024,
    4096,
    16384,
    65536,
    262144,
    1048576,
    4194304,
    16777216,
    67108864
  ];
  var MAX_HATCH_AMPS = 67108864;
  var MAX_VALID_AMPS = 4 * MAX_HATCH_AMPS + 128;
  function formatAmpsBadge(a) {
    if (a >= 1048576 && a % 1048576 === 0) return `${a / 1048576}MA`;
    if (a >= 1024 && a % 1024 === 0) return `${a / 1024}kA`;
    return `${a}A`;
  }
  var PARALLEL_PRESETS = [
    1,
    4,
    16,
    64,
    256,
    1024,
    4096,
    16384,
    65536,
    262144,
    1048576,
    4194304,
    16777216
  ];
  var INT_MAX = 2147483647;
  function getTierForVoltage(euPerTick) {
    if (euPerTick <= 0) return 0;
    for (let i = 0; i < VOLTAGE_TIERS.length; i++) {
      if (euPerTick <= VOLTAGE_TIERS[i].voltage) return i;
    }
    return VOLTAGE_TIERS.length - 1;
  }
  function getTierName(tier) {
    const idx = Math.max(0, Math.min(VOLTAGE_TIERS.length - 1, Math.floor(tier)));
    return VOLTAGE_TIERS[idx].name;
  }
  function getTierVoltage(tier) {
    const idx = Math.max(0, Math.min(VOLTAGE_TIERS.length - 1, Math.floor(tier)));
    return VOLTAGE_TIERS[idx].voltage;
  }
  function formatNumber(n, maxDecimals = 2) {
    if (!Number.isFinite(n)) return "0";
    const abs = Math.abs(n);
    if (abs === 0) return "0";
    if (abs < 5e-3 && abs >= 1e-3 && maxDecimals > 0) return n.toFixed(4).replace(/0+$/, "");
    if (abs < 1e-3) return (n < 0 ? "-" : "") + "<0.001";
    if (abs >= 1e15) return (n / 1e15).toFixed(2).replace(/\.?0+$/, "") + "P";
    if (abs >= 1e12) return (n / 1e12).toFixed(2).replace(/\.?0+$/, "") + "T";
    if (abs >= 1e9) return (n / 1e9).toFixed(2).replace(/\.?0+$/, "") + "G";
    if (abs >= 1e6) return (n / 1e6).toFixed(2).replace(/\.?0+$/, "") + "M";
    if (abs >= 1e4) return (n / 1e3).toFixed(2).replace(/\.?0+$/, "") + "k";
    if (abs >= 100) return n.toFixed(1).replace(/\.0$/, "");
    if (abs >= 10)
      return maxDecimals === 0 ? n.toFixed(0) : n.toFixed(Math.min(2, maxDecimals)).replace(/\.?0+$/, "");
    return maxDecimals === 0 ? n.toFixed(0) : n.toFixed(maxDecimals).replace(/\.?0+$/, "");
  }
  function formatExactInt(n) {
    return Math.round(n).toLocaleString("en-US");
  }
  function effectiveIngredientAmount(ing, boostTiers) {
    if (ing.ch === 0) return 0;
    const baseChance = ing.ch === void 0 ? 1e4 : ing.ch;
    const boost = (ing.b ?? 0) * Math.max(0, boostTiers);
    const effectiveChance = Math.min(1e4, Math.max(0, baseChance + boost)) / 1e4;
    return ing.n * effectiveChance;
  }
  var retired = (m) => !!m.tips?.some((t) => /已废弃|不可合成/.test(t));
  var fusion = (m) => !!m && /^gtceu:(luv|zpm|uv|uhv|uev)_fusion_reactor$/.test(m.id);
  var nanoTier = (m) => Number(m?.id.match(/^gtceu:nano_forge_([123])$/)?.[1] || 0);
  var combustion = (m) => !!m && /^gtceu:(large|extreme)_combustion_engine$/.test(m.id);
  var turbine = (m) => !!m && /_turbine$/.test(m.id) && m.multi;
  var fixedTier = (m) => !!m && (!m.multi || fusion(m));
  var nativeAmps = (m) => m.ocProfile === "generator" && !m.multi ? (m.tier > 3 ? 16 : 10) - 2 * m.tier : 1;
  var laser = (m) => structures[m.id] ? !!structures[m.id][1] : !!m.tips?.some((t) => t.includes("\u6FC0\u5149\u4ED3") && !t.includes("\u7981\u6B62"));
  var multiOnlyLaser = (m) => structures[m.id] ? !!structures[m.id][1] && !structures[m.id][0] : m.multi && !!m.tips?.some((t) => t.includes("\u53EA\u80FD\u4F7F\u7528\u6FC0\u5149\u4ED3"));
  var maxParallel = (tier) => Math.max(1, 4 ** (tier - 2));
  var baselinePower = (m) => Number(
    m.tips?.join(" ").match(/基础产能功率：([0-9,]+)/)?.[1].replaceAll(",", "") || 0
  );
  var ids = (names) => new Set(names.split(" ").map((x) => "gtceu:" + x));
  var advSpaceModule = (m) => m?.id === "gtladditions:astral_convergence_nexus" || m?.id === "gtladditions:nebula_reaper";
  var spaceModule = (m) => m?.id === "gtceu:assembler_module" || m?.id === "gtceu:resource_collection" || advSpaceModule(m);
  var batchMachine = (m) => !!m && [
    "gtladditions:quantum_syphon_matrix",
    "gtladditions:space_infinity_integrated_ore_processor",
    "gtladditions:fuxi_bagua_heaven_forging_furnace",
    "gtladditions:lucid_etchdreamer",
    "gtladditions:antientropy_condensation_center",
    "gtladditions:macro_atomic_resonant_fragment_stripper",
    "gtceu:advanced_multi_smelter"
  ].includes(m.id);
  var perfectSet = ids(
    "isa_mill large_chemical_reactor dimensional_focus_engraving_array plasma_condenser magic_manufacturer sps_crafting stellar_forge space_probe_surface_reception"
  );
  var standardSet = ids(
    "chemical_distort resource_collection assembler_module circuit_assembly_line implosion_compressor distillation_tower evaporation_plant vacuum_freezer assembly_line void_fluid_drilling_rig void_miner large_void_miner incubator lava_furnace disassembly bedrock_drilling_rig large_recycler large_gas_collector aggregation_device"
  );
  var parallelPerfect = ids(
    "pcb_factory dimensionally_transcendent_mixer suprachronal_assembly_line advanced_sps_crafting mass_fabricator precision_assembler dragon_egg_copier mage_assembler superconducting_electromagnetism crystalline_infinity flotation_cell_regulator gravitation_shockburst"
  );
  var parallelStandard = ids(
    "dissolving_tank rare_earth_centrifugal matter_fabricator decay_hastener fishing_ground large_incubator super_particle_collider qft integrated_ore_processor large_greenhouse element_copying atomic_energy_excitation_plant component_assembly_line digestion_tank"
  );
  var extraGcym = ids(
    "large_chemical_bath large_brewer mega_vacuum_freezer large_rock_crusher electric_implosion_compressor"
  );
  var fixedDurationMultiSet = ids(
    "door_of_create create_aggregation weather_control large_block_conversion_room"
  );
  function arcanicOutputChance(embeddedCount = 0) {
    const clamped = Math.min(42432, Math.max(0, embeddedCount));
    return Math.min(1, 0.3 + 0.7 * (clamped / 42432) ** 1.5);
  }
  function arcanicAstroMaxParallel(embeddedCount = 0) {
    if (embeddedCount <= 0) return 2048;
    return 2048 + 2 ** Math.floor(Math.log(8 * embeddedCount) / Math.log(1.7)) * 128;
  }
  function machineRules(m) {
    const id = m.id;
    if (/^gtceu:(ev|iv|luv)_rocket_engine$/.test(id))
      return { ...m, ocProfile: "generator", supportsParallelHatch: false };
    if (id === "gtceu:dimensionally_transcendent_plasma_forge")
      return { ...m, ocProfile: "perfect_subtick", supportsCoil: true, supportsParallelHatch: true };
    if (id === "gtceu:engraving_laser_plant")
      return { ...m, ocProfile: "perfect_subtick", supportsParallelHatch: true };
    if (id === "gtceu:wood_distillation")
      return { ...m, ocProfile: "standard", supportsParallelHatch: true };
    if (id === "gtladditions:subatomic_transmutatioon_core")
      return { ...m, ocProfile: "standard", supportsCoil: true, supportsParallelHatch: false };
    if (advSpaceModule(m))
      return { ...m, ocProfile: "standard", supportsParallelHatch: false };
    if (id === "gtceu:block_conversion_room")
      return { ...m, ocProfile: "standard", supportsParallelHatch: false };
    if (fixedDurationMultiSet.has(id))
      return { ...m, ocProfile: "standard", supportsParallelHatch: false };
    if (id === "gtladditions:arcanic_armillary")
      return { ...m, ocProfile: "standard", defaultParallel: 2048, supportsParallelHatch: true };
    if (fusion(m) || id === "gtceu:processing_plant" || id === "gtceu:multi_smelter" || nanoTier(m))
      return { ...m, supportsParallelHatch: false };
    if (id === "gtceu:greenhouse") return { ...m, ocProfile: "standard", supportsParallelHatch: false };
    if (id === "gtladditions:biological_simulation_laboratory") return { ...m, supportsParallelHatch: false };
    if (id === "gtladditions:quantum_syphon_matrix")
      return { ...m, supportsCoil: false, supportsParallelHatch: true };
    if (batchMachine(m))
      return {
        ...m,
        supportsCoil: !id.includes("ore_processor") && !id.includes("antientropy"),
        supportsParallelHatch: id.includes("fuxi") || id.includes("antientropy")
      };
    if (extraGcym.has(id)) return { ...m, ocProfile: "gcym", supportsParallelHatch: true };
    if (standardSet.has(id) || parallelStandard.has(id))
      return { ...m, ocProfile: "standard_subtick", supportsParallelHatch: parallelStandard.has(id) };
    if (perfectSet.has(id) || parallelPerfect.has(id))
      return { ...m, ocProfile: "perfect_subtick", supportsParallelHatch: parallelPerfect.has(id) };
    if (id === "gtceu:petrochemical_plant")
      return { ...m, ocProfile: "ebf_coil", supportsCoil: true, supportsParallelHatch: true };
    if (id === "gtceu:vacuum_drying_furnace")
      return { ...m, ocProfile: "standard_subtick", supportsCoil: true, supportsParallelHatch: false };
    return m;
  }
  var fakeTier = (v) => v < 32 ? 0 : 1 + Math.floor(Math.log2(Math.floor(v / 32)) / 2);
  function computeMachinePhysics(r, m, c, explain = true) {
    if (m) m = machineRules(m);
    const smelting = r.t === "minecraft:smelting";
    if (smelting && m?.types.includes("gtceu:electric_furnace"))
      r = { ...r, t: "gtceu:electric_furnace", eu: 4 };
    const base = r.eu || 0, gen = r.eup || 0, rawD = Math.max(1, r.d || 1);
    const rawMaint = c.maintenanceDurationMultiplier;
    const maintMul = m?.multi && structures[m.id]?.[4] && !(gen && !base) && !r.data?.duration_is_total_cwu && typeof rawMaint === "number" && Number.isFinite(rawMaint) && rawMaint > 0 && Math.abs(rawMaint - 1) > 1e-9 ? rawMaint : 1;
    const d = maintMul === 1 ? rawD : Math.max(1, Math.floor(rawD * maintMul));
    const supply = linkedPower(c);
    const tier = supply?.tier ?? Math.min(14, Math.max(0, c.voltageTier)), v = getTierVoltage(tier);
    const amps = supply?.amps ?? c.amps, power = supply?.power ?? v * amps, rt = getTierForVoltage(base || gen);
    const steps = [];
    const step = (label, expr) => steps.push({ label, expr });
    const p = {
      valid: true,
      recipeTier: rt,
      supplyVoltage: v,
      supplyAmps: amps,
      supplyEUt: power,
      baseEUt: base,
      baseDuration: rawD,
      adjustedBaseEUt: base,
      adjustedBaseDuration: d,
      actualEUt: 0,
      generatedEUt: 0,
      actualDuration: d,
      hatchParallel: 1,
      subtickParallel: 1,
      totalParallel: 1,
      ocCount: 0,
      perfectOcCount: 0,
      craftsPerSec: 0,
      cwuPerSec: r.cwu || 0,
      chanceBoostTiers: 0,
      steps
    };
    const fail = (msg) => {
      explain && step("\u4E0D\u53EF\u8FD0\u884C", msg);
      return { ...p, valid: false, error: msg, actualEUt: 0, generatedEUt: 0, craftsPerSec: 0 };
    };
    const finish = (ticks2, parallel = 1, sub2 = 1) => {
      p.actualDuration = Math.max(1, Math.floor(ticks2));
      p.hatchParallel = parallel;
      p.subtickParallel = sub2;
      p.totalParallel = parallel * sub2;
      p.craftsPerSec = 20 * p.totalParallel / p.actualDuration;
      explain && step(
        "\u4EA7\u7387",
        p.totalParallel + " \xD7 20 \xF7 " + p.actualDuration + " t = " + formatNumber(p.craftsPerSec, 5) + " \u6B21/s"
      );
      return p;
    };
    if (!m || retired(m)) return fail("\u673A\u578B\u7F3A\u5931\u6216\u5DF2\u5E9F\u5F03\uFF0C\u8BF7\u66F4\u6362\u673A\u5668");
    if (!Number.isFinite(power) || power <= 0 || !Number.isSafeInteger(amps) || amps < 1 || amps > MAX_VALID_AMPS || !Number.isInteger(tier))
      return fail("\u4F9B\u7535\u53C2\u6570\u65E0\u6548");
    if (fixedTier(m) && m.ocProfile !== "crafting" && m.ocProfile !== "steam" && tier !== m.tier)
      return fail("\u673A\u578B\u56FA\u5B9A\u4E3A " + getTierName(m.tier) + "\uFF0C\u8BF7\u91CD\u65B0\u9009\u673A");
    const id = m.id, profile = m.ocProfile, steam = profile === "steam";
    const coil = GTL_COILS[c.coilIndex] ?? GTL_COILS[0];
    const recipeTier = Math.max(Number(r.data?.euTier ?? rt), profile === "gcym" ? rt : 0);
    const layout = structures[m.id];
    const dual = (supply?.count ?? c.hatchCount ?? 1) > 1 && (!layout || (supply ? Math.max(layout[0], layout[1]) : layout[Number(amps >= 256)]) >= 2);
    const mt = m.multi && !fusion(m) ? Math.min(14, tier + Number(dual)) : tier;
    p.chanceBoostTiers = Math.max(0, mt - Math.max(1, recipeTier));
    const required = Number(r.data?.ebf_temp || 0), temp = coil.temperature + 100 * Math.max(0, mt - 2);
    if ((r.ii ?? []).some((i) => i.id.startsWith("#"))) return fail("\u672A\u89E3\u6790\u539F\u6599\u6807\u7B7E\uFF0C\u65E0\u6CD5\u786E\u8BA4\u914D\u65B9\u53EF\u7528");
    if (r.ii?.some((i) => i.inferred)) p.caution = "\u90E8\u5206\u6807\u7B7E\u6309\u7269\u54C1\u76EE\u5F55\u63A8\u65AD\uFF0C\u8BF7\u6838\u5BF9\u6E38\u620F\u5185 JEI";
    if (maintMul !== 1) {
      explain && step(
        "\u7EF4\u62A4\u4ED3\u8017\u65F6",
        rawD + " t \xD7 " + formatNumber(maintMul, 4) + " (" + formatNumber(1 / maintMul, 2) + "\xD7) \u2192 " + d + " t"
      );
    }
    if (smelting && r.t === "gtceu:electric_furnace") {
      explain && step("\u70E7\u70BC\u8F6C\u7535\u7089", "\u57FA\u7840 4 EU/t \xB7 \u539F\u914D\u65B9 " + rawD + " t");
      if (id === "gtladditions:helioflare_power_forge")
        return fail("\u9700\u4F2A\u6052\u661F\u4E3B\u673A\u4E0E\u65E0\u7EBF\u4F9B\u7535\u53C2\u6570\uFF0C\u6682\u4E0D\u8BA1\u7B97\u8BE5\u6A21\u5757\u7684\u70E7\u70BC\u4EA7\u80FD");
    }
    if (multiOnlyLaser(m) && amps < 256) return fail("\u9700\u8981\u6FC0\u5149\u4ED3\uFF0C\u8BF7\u8BBE\u7F6E\u5BF9\u5E94\u603B\u5B89\u57F9");
    if (profile === "crafting" || r.t === "minecraft:crafting" || r.t === "minecraft:smelting") {
      if (r.t === "minecraft:campfire_cooking") {
        explain && step("\u8425\u706B", "\u70B9\u71C3\u65F6\u56DB\u4E2A\u70F9\u996A\u69FD\u540C\u65F6\u5DE5\u4F5C\uFF0C\u672A\u8BA1\u4EBA\u5DE5\u8865\u6599");
        return finish(d, 4);
      }
      explain && step("\u65E0\u7535\u529B", "\u6309\u6570\u636E\u5E93\u7684\u5355\u6B21\u65F6\u957F\u4F30\u8BA1\uFF0C\u672A\u8BA1\u4EBA\u5DE5\u64CD\u4F5C\u548C\u71C3\u6599");
      return finish(d);
    }
    if (gen && !base) {
      let par2 = 1, out = gen, duration = d;
      if (!m.multi && profile === "generator") {
        const a = nativeAmps(m);
        const eff = r.t === "gtceu:steam_turbine" ? 125 - 25 * tier : r.t === "gtceu:rocket_engine" ? 80 - 15 * (tier - 4) : r.t === "gtceu:naquadah_reactor" ? 100 + 50 * (tier - 5) : 105 - 5 * tier;
        par2 = Math.floor(v * a / gen);
        duration = Math.floor(d * eff / 100);
        out = par2 * gen;
        explain && step("\u53D1\u7535", a + " A \xB7 " + eff + "% \xB7 " + d + " \u2192 " + duration + " t");
      } else if (combustion(m)) {
        const extreme = id.includes("extreme"), boost = !!c.oxygenBoost;
        const nominal = extreme ? 32768 : 8192;
        par2 = Math.floor(nominal * (boost ? 2 : 1) / gen);
        out = Math.floor(par2 * gen * (boost ? extreme ? 2 : 1.5 : 1));
        p.auxiliary = { "gtceu:lubricant": 20 / 72 };
        if (boost) p.auxiliary[extreme ? "gtceu:liquid_oxygen" : "gtceu:oxygen"] = extreme ? 80 : 20;
        explain && step("\u5185\u71C3", boost ? "\u589E\u538B \xB7 \u8017\u53CC\u500D\u71C3\u6599" : "\u5E38\u89C4 \xB7 \u6BCF 72 tick \u8017 1 L \u6DA6\u6ED1\u6CB9");
      } else if (turbine(m) && baselinePower(m)) {
        if (!c.rotorPower || !c.rotorEfficiency) return fail("\u8BF7\u5728\u8C03\u8282\u5668\u586B\u5199\u8F6C\u5B50\u652F\u67B6\u603B\u529F\u7387\u548C\u603B\u6548\u7387");
        const max = Math.floor(baselinePower(m) * c.rotorPower / 100);
        const per = gen * c.rotorEfficiency / 100;
        par2 = Math.max(1, Math.floor(max / per));
        out = Math.floor(per * par2);
        explain && step("\u8F6C\u5B50", "\u6EE1\u8F6C\u901F\uFF0C\u8D77\u59CB\u4F59\u91CF 0 \xB7 \u4E0A\u9650 " + max + " EU/t");
        if (max !== out) p.caution = "\u6DA1\u8F6E\u6309\u9996\u8F6E\u6EE1\u8F6C\u901F\u8BA1\u7B97\uFF0C\u4F59\u91CF\u4F1A\u8DE8\u5468\u671F\u53D8\u5316";
      } else if (id === "gtceu:large_naquadah_reactor" || id === "gtceu:annihilate_generator") {
        let ocOut = gen, ocDur = d, ocs = 0;
        while (ocs < 16 && ocOut * 4 <= power && ocDur / 4 >= 1) {
          ocOut *= 4;
          ocDur /= 4;
          ocs++;
        }
        duration = Math.floor(ocDur);
        out = Math.floor(ocOut);
        p.ocCount = ocs;
        p.perfectOcCount = ocs;
        explain && step("\u53D1\u7535\u8D85\u9891", ocs + " \u6B21 \xB7 \u8F93\u51FA \xD74^" + ocs + " \xB7 \u65F6\u957F " + d + " \u2192 " + duration + " t");
      } else return fail("\u6B64\u4E13\u7528\u53D1\u7535\u673A\u5C1A\u65E0\u6821\u9A8C\u89C4\u5219\uFF0C\u672A\u8BA1\u53D1\u7535\u91CF");
      if (!par2 || duration < 1 || out > power)
        return fail("\u8F93\u51FA\u9700\u8981 " + out + " EU/t\uFF0C\u5F53\u524D\u4E0A\u9650 " + power + " EU/t");
      p.generatedEUt = out;
      explain && step("\u8F93\u51FA", out + " EU/t \xB7 \u989D\u5B9A\u4E0A\u9650 " + power + " EU/t");
      return finish(duration, par2);
    }
    if (steam) {
      const hp = id.includes(":hp_"), large = id.includes(":large_steam_");
      const oc = c.steamOC ?? -1, basic = ["gtceu:steam_grinder", "gtceu:steam_oven"].includes(id);
      if (base > (m.multi && !basic && oc >= 0 ? 128 : 32)) return fail("\u8D85\u8FC7\u84B8\u6C7D\u8BBE\u5907\u914D\u65B9\u7B49\u7EA7");
      if (id === "gtceu:dimensionally_transcendent_steam_oven" && r.t === "gtceu:electric_furnace") {
        const par3 = Math.min(524288, c.availableCrafts || 524288);
        const flow2 = Math.ceil(Math.max(1, Math.floor(base * 0.01)) * par3 * 0.5 * 3 ** Math.max(0, oc));
        p.auxiliary = { "gtceu:steam": flow2 * 20 };
        explain && step("\u8D85\u7EF4\u5EA6\u84B8\u6C7D\u7194\u7089", par3 + " \u8DEF \xB7 1 t \xB7 \u84B8\u6C7D " + flow2 + " L/t");
        return finish(1, par3);
      }
      if (!base || id.includes("dimensionally")) return fail("\u672A\u6838\u5B9E\u6B64\u84B8\u6C7D\u5DE5\u827A\uFF0C\u6682\u4E0D\u4F30\u7B97");
      const par2 = m.multi ? large ? 64 : 8 : 1;
      const ticks2 = !m.multi ? d * (hp ? 1 : 2) : basic ? d * 1.5 : d * (large ? 0.5 : 1) / 2 ** Math.max(0, oc);
      const flow = !m.multi ? base * (hp ? 2 : 1) : basic ? Math.ceil(Math.min(32, Math.ceil(base * 1.33)) * 0.5) : Math.ceil(base * par2 * 0.5 * 3 ** Math.max(0, oc));
      p.auxiliary = { "gtceu:steam": flow * 20 };
      explain && step("\u84B8\u6C7D", flow + " L/t \xB7 \u4E0D\u5360\u7528\u7535\u7F51");
      return finish(ticks2, par2);
    }
    if (!base) {
      if (id === "gtladditions:arcanic_armillary" && r.t === "gtceu:arcanic_astral_injection") {
        const embedded = Math.min(42432, Math.max(0, c.astralArrayCount ?? 0));
        const par2 = arcanicAstroMaxParallel(embedded);
        const chance = arcanicOutputChance(embedded);
        p.outputMultiplier = chance;
        p.caution = "\u65E0\u7EBF\u7535\u7F51\u76F4\u4F9B (\u5355\u5E76\u884C Long.MAX EU/t)\uFF0C\u9700\u4F34\u751F\u8FD0\u884C\u4E2D\u7684\u5965\u672F\u661F\u56FE";
        explain && step(
          "\u5965\u6CD5\u6CE8\u5165",
          `\u7EE7\u627F\u661F\u56FE\u5E76\u884C ${formatExactInt(par2)} \xB7 \u5D4C\u5165\u661F\u9635 ${formatExactInt(embedded)} \u2192 \u4EA7\u51FA\u6982\u7387 ${(chance * 100).toFixed(2)}%`
        );
        return finish(d, par2);
      }
      if (profile === "generator" || r.t.includes("boiler")) return fail("\u7F3A\u5C11\u53EF\u6838\u9A8C\u7684\u80FD\u91CF\u8F93\u51FA\u5B57\u6BB5");
      p.caution = "\u6570\u636E\u5E93\u672A\u63D0\u4F9B EU/t\uFF0C\u4EC5\u6309\u539F\u59CB\u914D\u65B9\u901F\u7387\u5217\u6599";
      return finish(d);
    }
    if (gen) return fail("\u6682\u672A\u6821\u9A8C\u53CC\u5411\u80FD\u91CF\u914D\u65B9");
    explain && step(
      "\u4F9B\u7535",
      (supply?.terms ?? formatExactInt(v) + " V \xD7 " + amps + " A") + " = " + formatExactInt(power) + " EU/t \xB7 \u51C6\u5165 " + getTierName(mt)
    );
    if (m.multi && m.supportsParallelHatch && c.parallelLimit > maxParallel(14))
      return fail("\u5E76\u884C\u8BBE\u7F6E\u8D85\u8FC7 MAX \u5E76\u884C\u4ED3\u4E0A\u9650");
    if (!m.multi && (amps !== 1 || c.parallelLimit > 1)) return fail("\u5355\u65B9\u5757\u4E0D\u652F\u6301\u5916\u63A5\u5E76\u884C\u4ED3\u6216\u8C03\u6574\u7535\u6D41");
    if (m.multi && amps >= 256 && !laser(m) && !c.energyLinked && !c.energyLinkedHatches?.length) return fail("\u6B64\u673A\u5668\u672A\u6807\u6CE8\u6FC0\u5149\u4ED3\u652F\u6301");
    if (dual && amps < 2) return fail("\u53CC\u4ED3\u603B\u7535\u6D41\u4E0D\u8DB3");
    if (recipeTier > mt) return fail("\u914D\u65B9\u9700\u8981 " + getTierName(recipeTier) + "\uFF0C\u5F53\u524D\u51C6\u5165 " + getTierName(mt));
    if (id === "gtladditions:subatomic_transmutatioon_core") {
      const UHV_EUT = 1966080;
      if (coil.temperature < 14400) return fail("\u53EA\u80FD\u4F7F\u7528\u6CF0\u5766\u94A2\u6216\u4EE5\u4E0A\u7EBF\u5708\uFF08\u2265 14,400 K\uFF09");
      if (mt < 9 || power < UHV_EUT) return fail("\u9700\u8981 UHV \u7535\u538B\u80FD\u6E90\u8F93\u5165\u4ED3\uFF08\u81F3\u5C11 1,966,080 EU/t\uFF09");
      const cardIdx = Math.max(1, Math.min(4, Math.round(c.moduleTier ?? 1)));
      const [cardName, exp, dur] = [
        ["\u8F6C\u6362\u5361", 2, 60],
        ["\u9AD8\u901F\u8F6C\u6362\u5361", 3.5, 40],
        ["\u6781\u9650\u8F6C\u6362\u5361", 4.2, 30],
        ["\u661F\u9635", 6.35, 20]
      ][cardIdx - 1];
      const baseTemp = Math.floor(coil.temperature / 100);
      const par2 = Math.max(1, Math.trunc(Math.pow(baseTemp, exp)));
      p.actualEUt = UHV_EUT;
      explain && step(
        "\u4E9A\u539F\u5B50\u7F6E\u6362",
        `${cardName} \xB7 (${baseTemp})^${exp} = ${formatExactInt(par2)} \u8DEF \xB7 \u56FA\u5B9A UHV / ${dur} t`
      );
      return finish(dur, par2, 1);
    }
    if ((id === "gtceu:block_conversion_room" || id === "gtceu:large_block_conversion_room") && r.t === "gtceu:em_resonance_conversion_field") {
      if (mt < 2) return fail("\u65B9\u5757\u8F6C\u6362\u5BA4\u9700\u8981 MV \u6216\u4EE5\u4E0A\u7535\u538B");
      const am = id === "gtceu:large_block_conversion_room" ? 64 : 4;
      const fast = (c.moduleTier ?? 1) >= 2;
      const par2 = fast ? 15552 : Math.max(1, mt * am - 7);
      p.actualEUt = Math.min(power, Math.max(128, getTierVoltage(mt)));
      explain && step(
        "\u65B9\u5757\u8F6C\u6362",
        `${fast ? "\u9AD8\u901F\u8F6C\u6362\u6A21\u62DF\u5361" : "\u5E38\u89C4 / \u8F6C\u6362\u6A21\u62DF\u5361"} \xB7 \u6BCF\u6B21 ${formatExactInt(par2)} \u4E2A / 20 t`
      );
      return finish(20, par2, 1);
    }
    if (advSpaceModule(m)) {
      const host = c.elevatorTier ?? 8;
      const motor = c.moduleTier ?? 1;
      const mk2 = !!c.elevatorMk2;
      if (host < 8) return fail("\u592A\u7A7A\u7535\u68AF\u4E3B\u673A\u7535\u538B\u4E0D\u8DB3\uFF0C\u81F3\u5C11\u9700\u8981 UV");
      const reqMotor = Number(r.data?.SEPMTier ?? 1);
      if (reqMotor > motor) return fail("\u592A\u7A7A\u7535\u68AF\u52A8\u529B\u6A21\u5757\u7B49\u7EA7\u4E0D\u8DB3\uFF0C\u914D\u65B9\u9700\u8981 MK" + reqMotor);
      const durMul = 0.8 ** (host - 8);
      const perThreadPar = (mk2 ? 12 : 8) ** (motor - 1);
      const threads = 128 + (c.extraThreads ?? 0);
      const limit2 = Math.min(Number.MAX_SAFE_INTEGER, perThreadPar * threads);
      const minTicks = c.minimumTicks ?? 20;
      const euPerCraft = base * d * durMul;
      const autoBatch = Math.min(limit2, Math.max(1, Math.floor(power * minTicks / Math.max(1, euPerCraft))));
      const batch = c.batchSize && c.batchSize > 0 ? c.batchSize : autoBatch;
      if (batch > limit2) return fail("\u672C\u8F6E\u5E76\u884C\u8D85\u8FC7\u4E0A\u9650 " + formatExactInt(limit2));
      const total = euPerCraft * batch;
      const duration = Math.max(1, Math.round(Math.max(minTicks, total / power)));
      if (duration > INT_MAX) return fail("\u6279\u6B21\u8D85\u51FA\u65F6\u957F\u8303\u56F4\uFF0C\u8BF7\u51CF\u5C11\u672C\u8F6E\u4EFD\u6570");
      p.actualEUt = Math.max(1, Math.min(power, Math.floor(total / duration)));
      const pct = Math.round(durMul * 1e3) / 10;
      explain && step(
        "\u592A\u7A7A\u7535\u68AF",
        `${mk2 ? "\u592A\u7A7A\u7535\u68AF MK2" : "\u592A\u7A7A\u7535\u68AF"} ${getTierName(host)}\uFF08\u8017\u65F6/\u8017\u80FD \xD7${pct}%\uFF09 \xB7 \u52A8\u529B\u6A21\u5757 MK${motor}`
      );
      explain && step(
        "\u8FDB\u9636\u5E76\u884C",
        `${mk2 ? "12" : "8"}^${motor - 1} = ${formatExactInt(perThreadPar)}/\u7EBF\u7A0B \xD7 ${threads} \u7EBF\u7A0B \u2192 \u672C\u8F6E ${formatExactInt(batch)} \u8DEF \xB7 ${duration} t`
      );
      return finish(duration, batch, 1);
    }
    if (id === "gtladditions:biological_simulation_laboratory") {
      const [max, multiplier, time] = [
        [64, 1, 1],
        [2048, 0.9, 0.9],
        [16384, 0.8, 0.6],
        [262144, 0.6, 0.4]
      ][c.labUpgrade ?? 0];
      const par2 = Math.min(max, Math.floor(power / base));
      if (par2 < 1) return fail("\u57FA\u7840\u4F9B\u7535\u4E0D\u8DB3");
      p.actualEUt = Math.max(1, Math.floor(base * par2 * multiplier));
      explain && step("\u751F\u7269\u6A21\u62DF", "\u666E\u901A\u5355\u914D\u65B9 \xB7 " + par2 + " \u8DEF \xB7 \u603B\u529F\u7387 \xD7" + multiplier + " \xB7 \u65F6\u957F \xD7" + time);
      return finish(Math.floor(d * time), par2);
    }
    if (batchMachine(m)) {
      const core = id === "gtceu:advanced_multi_smelter";
      const ore = id.includes("space_infinity"), strip = id.includes("macro_atomic");
      const ice = id.includes("antientropy"), fuxi = id.includes("fuxi");
      if (required > temp) return fail("\u7089\u6E29\u4E0D\u8DB3\uFF0C\u9700\u8981 " + required + " K");
      const minTicks = core ? 20 : c.minimumTicks ?? 20;
      const threads = core ? 64 : 128 + (c.extraThreads ?? 0);
      const coilPar = Math.min(INT_MAX, Math.floor(2 ** (coil.temperature / 900)));
      const n = c.astralArrays ?? 0;
      const stripMax = Math.round(
        (1536 + Math.floor(Math.max(coil.temperature - 21600, 0) / 1200) * 300) * (n ? 2 ** (6 + 10 * ((n - 1) / 184) ** 2) : 1)
      );
      const limit2 = ore ? Number.MAX_SAFE_INTEGER : strip ? stripMax : (fuxi || ice || id.includes("syphon") ? c.parallelLimit : coilPar) * threads;
      const batch = core ? Math.min(c.batchSize ?? limit2, c.availableCrafts || Infinity) : c.batchSize ?? 1;
      if (core) explain && step("\u7EBF\u5708\u5E76\u884C", coil.temperature + " K \xB7 " + coilPar + " \xD7 64 = " + formatExactInt(limit2) + " \u4EFD/\u6279");
      if (batch > limit2) return fail("\u672C\u8F6E\u8D85\u8FC7\u5E76\u884C\u4E0A\u9650 " + formatExactInt(limit2));
      const total = base * (core ? rawD * maintMul : d) * batch * (strip ? 4 : ice && c.heatCapacitor ? 0.35 : 1);
      const duration = core ? Math.floor(Math.max(minTicks, total / power)) : Math.round(Math.max(minTicks, total / power));
      if (duration > INT_MAX) return fail("\u6279\u6B21\u8D85\u51FA\u65F6\u957F\u8303\u56F4\uFF0C\u8BF7\u51CF\u5C11\u672C\u8F6E\u4EFD\u6570");
      p.actualEUt = Math.min(power, Math.floor(total / minTicks));
      if (!p.actualEUt) return fail("\u672C\u8F6E\u80FD\u91CF\u4F4E\u4E8E\u6574\u6570 EU/t\uFF0C\u8BF7\u589E\u52A0\u6279\u91CF");
      if (ore) p.auxiliary = { "gtceu:stellar_energy_rocket_fuel": 1e5 * 20 / duration };
      if (ice) {
        const dust = c.heatCapacitor ? Number(batch > INT_MAX) : Math.min(INT_MAX, Math.floor(5 * (batch / 524288 + 51 * Math.log(batch)) / Math.max(1, mt - 9)));
        if (dust) p.extraItems = { "kubejs:dust_cryotheum": dust * 20 / duration };
      }
      explain && step(
        "\u6279\u5904\u7406",
        "\u5355\u914D\u65B9 \xB7 \u6709\u7EBF \xB7 " + batch + " \u4EFD / " + (ore ? "\u5E93\u5B58\u9650\u5236" : formatExactInt(limit2)) + " \xB7 \u6700\u77ED " + minTicks + " t"
      );
      explain && step("\u603B\u80FD\u91CF", formatNumber(total) + " EU \xB7 " + formatNumber(p.actualEUt) + " EU/t");
      return finish(duration, batch);
    }
    if (r.data?.duration_is_total_cwu) {
      const total = Number(r.data.gtlcore_total_cwu ?? d), draw = c.availableCwu ?? r.cwu ?? 0;
      if (!draw || draw < Math.min(total, r.cwu || 0) || base > power)
        return fail("\u7814\u7A76\u7AD9\u4F9B\u7535\u6216\u6BCF tick \u53EF\u7528\u7B97\u529B\u4E0D\u8DB3");
      p.actualEUt = base;
      p.cwuPerSec = Math.min(total, draw);
      explain && step("\u7814\u7A76", total + " CWU \xF7 " + draw + " CWU/t \xB7 \u5411\u4E0A\u53D6\u6574");
      return finish(Math.ceil(total / draw));
    }
    const isFusion = fusion(m), nano = nanoTier(m), nt = Number(r.data?.nano_forge_tier ?? 1);
    if (isFusion) {
      const h = c.fusionHatches ?? 16, capacity = h * 1e7 * 2 ** (tier - 6);
      const start = Number(r.data?.eu_to_start);
      if (!start || h < 1 || h > 16 || start > capacity)
        return fail("\u542F\u52A8\u9700 " + formatNumber(start) + " EU \xB7 \u7F13\u5B58 " + formatNumber(capacity) + " EU");
      explain && step("\u542F\u52A8", formatExactInt(start) + " EU / " + formatExactInt(capacity) + " EU");
    }
    if (nano && nt > nano) return fail("\u9700\u8981 " + nt + " \u9636\u7EB3\u7C73\u953B\u7089");
    if (nano) explain && step("\u8702\u7FA4", ["", "\u78B3", "\u4E2D\u5B50\u7D20", "\u9F99"][nano] + "\u7EB3\u7C73\u8702\u7FA4 \xD7 " + (c.swarmCount ?? 1));
    const vdf = id === "gtceu:vacuum_drying_furnace";
    const dtpf = id === "gtceu:dimensionally_transcendent_plasma_forge";
    const laserPlant = id === "gtceu:engraving_laser_plant";
    const fixedDurMulti = fixedDurationMultiSet.has(id);
    const ebf = id === "gtceu:electric_blast_furnace" || id === "gtceu:mega_blast_furnace" || id === "gtceu:alloy_blast_smelter" || id === "gtceu:mega_alloy_blast_smelter" && r.t === "gtceu:alloy_blast_smelter" || vdf && r.t === "gtceu:vacuum_drying";
    const cracker = id === "gtceu:petrochemical_plant" || /^gtceu:(large_)?cracker$/.test(id);
    const pyro = /^gtceu:(large_)?pyrolyse_oven$/.test(id);
    const chem = ["gtceu:chemical_plant", "gtceu:large_chemical_plant"].includes(id);
    const gcym = profile === "gcym" || id === "gtceu:mega_blast_furnace" || id === "gtceu:mega_alloy_blast_smelter";
    const processing = profile === "processing_plant";
    const special = !!(ebf || cracker || pyro || nano || isFusion);
    if (dtpf) {
      const dtpfTemp = coil.temperature === 273 ? 32e3 : coil.temperature;
      if (r.t === "gtceu:stellar_forge" && dtpfTemp !== 32e3)
        return fail("\u6052\u661F\u70ED\u80FD\u7194\u70BC\u6A21\u5F0F\u5FC5\u987B\u4F7F\u7528\u8D85\u7EA7\u70ED\u5BB9\u7EBF\u5708 (273K)");
      if (r.t !== "gtceu:stellar_forge" && required > dtpfTemp)
        return fail("\u7EBF\u5708\u6E29\u5EA6\u4E0D\u8DB3\uFF0C\u9700\u8981 " + required + " K\uFF0C\u5F53\u524D\u7B49\u6548 " + dtpfTemp + " K");
      explain && step("\u8D85\u7EF4\u7089\u6E29", coil.name + " (\u7B49\u6548 " + dtpfTemp + " K)");
    }
    if (ebf && (!required || temp < required))
      return fail("\u7089\u6E29\u4E0D\u8DB3\uFF0C\u9700\u8981 " + required + " K\uFF0C\u5F53\u524D " + temp + " K");
    if (m.multi && profile !== "standard" && !special && !vdf && !dtpf && !laserPlant && !fixedDurMulti && !gcym && !chem && !processing && !standardSet.has(id) && !parallelStandard.has(id) && !perfectSet.has(id) && !parallelPerfect.has(id)) {
      if (id !== "gtceu:multi_smelter" && !c.allowEstimate)
        return fail("\u4E13\u5C5E\u673A\u5236\u672A\u6838\u5B9E\uFF0C\u5DF2\u505C\u7B97 \xB7 \u8C03\u8282\u5668\u53EF\u9009\u57FA\u7840\u4F30\u7B97");
      if (id !== "gtceu:multi_smelter") p.caution = "\u4E13\u5C5E\u4FEE\u6B63\u672A\u6838\u5B9E \xB7 \u4EC5\u5217\u57FA\u7840\u5DE5\u827A\u4F30\u7B97";
      if (required && temp < required) return fail("\u9700\u8981 " + required + " K");
    }
    let eu = base, ticks = d;
    if (id === "gtceu:multi_smelter") {
      const par2 = 32 * coil.level;
      const discount = [1, 1, 2, 2, 4, 4, 8, 8][coil.index] ?? (coil.index === 16 ? 1 : 8);
      const start = 4 * Math.max(1, Math.floor(par2 / 8 / discount));
      if (start > power) return fail("\u591A\u91CD\u7194\u7089\u4F9B\u7535\u4E0D\u8DB3");
      eu = start;
      ticks = Math.max(1, Math.floor(256 * maintMul));
      while (eu * 4 <= power && ticks >= 2 && p.ocCount < fakeTier(power) - Math.max(1, getTierForVoltage(start))) {
        p.ocCount++;
        eu *= 4;
        ticks /= 2;
      }
      p.actualEUt = eu;
      p.adjustedBaseEUt = start;
      p.adjustedBaseDuration = Math.max(1, Math.floor(256 * maintMul));
      explain && step("\u591A\u91CD\u7194\u7089", par2 + " \u8DEF \xB7 " + eu + " EU/t");
      return finish(ticks, par2);
    }
    if (spaceModule(m)) {
      const host = c.elevatorTier ?? 8, motor = c.moduleTier ?? 1;
      if (host < 8) return fail("\u592A\u7A7A\u7535\u68AF\u4E3B\u673A\u7535\u538B\u4E0D\u8DB3\uFF0C\u81F3\u5C11\u9700\u8981 UV");
      const reqMotor = Number(r.data?.SEPMTier ?? 1);
      if (reqMotor > motor) return fail("\u592A\u7A7A\u7535\u68AF\u52A8\u529B\u6A21\u5757\u7B49\u7EA7\u4E0D\u8DB3\uFF0C\u914D\u65B9\u9700\u8981 MK" + reqMotor);
      const durMul = 0.8 ** (host - 8);
      ticks = Math.max(1, Math.floor(d * durMul));
      const pct = Math.round(durMul * 1e3) / 10;
      explain && step(
        "\u592A\u7A7A\u7535\u68AF",
        `${getTierName(host)} \u4E3B\u673A\uFF08\u8017\u65F6 \xD7${pct}%\uFF09 \xB7 \u52A8\u529B\u6A21\u5757 MK${motor}\uFF08\u4E0A\u9650 4^${motor - 1}\uFF09 \u2192 ${ticks} t`
      );
    }
    if (id === "gtceu:chemical_distort" && coil.temperature < required)
      return fail("\u7EBF\u5708\u6E29\u5EA6\u4E0D\u8DB3\uFF0C\u626D\u66F2\u4EEA\u65E0\u7535\u538B\u52A0\u6E29");
    if (id === "gtceu:dimensionally_transcendent_mixer" && r.t === "gtceu:mixer")
      ticks = Math.max(1, Math.floor(d * 0.2));
    if (id === "gtceu:pcb_factory" && c.pcbSwarm) {
      const vibranium = c.pcbSwarm === "vibranium";
      const count = c.swarmCount ?? 1;
      const factor2 = Math.max((100 - count * (vibranium ? 1 : 0.5)) / 100, vibranium ? 0.36 : 0.68);
      ticks = Math.max(1, Math.floor(d * factor2));
      if (vibranium) eu = Math.max(1, Math.floor(base * 0.25));
      explain && step(
        "PCB \u5DE5\u5382",
        (vibranium ? "\u632F\u91D1" : "\u91D1") + "\u8702\u7FA4 \xD7 " + count + " \xB7 \u65F6\u957F \xD7" + factor2 + " \xB7 " + eu + " EU/t"
      );
    }
    if (id === "gtceu:suprachronal_assembly_line") ticks = Math.max(1, Math.floor(d * 0.4));
    if (id === "gtceu:isa_mill") explain && step("\u78E8\u7403", Number(r.data?.grindball) === 2 ? "\u94DD\u78E8\u7403" : "\u7682\u77F3\u78E8\u7403");
    if (id === "gtceu:dissolving_tank") explain && step("\u6BD4\u4F8B", "\u6309\u914D\u65B9\u6BD4\u4F8B\u914D\u5165\u4E24\u79CD\u6D41\u4F53\uFF0C\u5B9E\u9645\u5E93\u5B58\u6BD4\u4F8B\u9519\u8BEF\u4F1A\u4E22\u4EA7\u7269");
    if (id === "gtceu:greenhouse") explain && step("\u5149\u7167", "\u6309\u9732\u5929\u5149\u7167 \u2265 13 \u8BA1\u7B97");
    if (id === "gtceu:large_arc_smelter" && r.t === "gtceu:lightning_processor") ticks *= 4;
    if (chem || gcym || processing) {
      const factor2 = chem ? 1 - coil.tier * 0.05 : 1;
      eu = Math.max(1, Math.floor(base * (factor2 * (processing ? 0.9 : 0.8))));
      ticks = Math.max(1, Math.floor(ticks * (factor2 * 0.6)));
      explain && step("\u4FEE\u6B63", base + " \u2192 " + eu + " EU/t \xB7 " + d + " \u2192 " + ticks + " t");
    }
    if (ebf) {
      ticks = Math.max(1, Math.floor(ticks * Math.max(0.5, required / temp)));
      explain && step("\u7089\u6E29", temp + " K \xB7 \u9700\u6C42 " + required + " K \xB7 \u4FEE\u6B63\u540E " + ticks + " t");
    }
    p.adjustedBaseDuration = ticks;
    p.adjustedBaseEUt = eu;
    const budget = isFusion ? v : power;
    if (eu > budget) return fail("\u81F3\u5C11\u9700\u8981 " + formatExactInt(eu) + " EU/t");
    let maxPar = 1;
    if (spaceModule(m)) maxPar = 4 ** ((c.moduleTier ?? 1) - 1);
    else if (id === "gtceu:chemical_distort")
      maxPar = Math.max(1, Math.floor((coil.temperature - required) / 100) * 4);
    else if (id === "gtceu:dimensional_focus_engraving_array")
      maxPar = Math.min(INT_MAX, Math.floor(2 ** (coil.temperature / 900)));
    else if (vdf && r.t === "gtceu:dehydrator")
      maxPar = Math.min(INT_MAX, Math.floor(2 ** Math.floor(coil.temperature / 900)));
    else if (id === "gtceu:large_recycler") maxPar = Math.max(1, 4 ** Math.max(0, mt - 4));
    else if (id === "gtceu:large_gas_collector") maxPar = 1e5;
    else if (id === "gtceu:aggregation_device") maxPar = Math.max(1, 2 ** Math.max(0, mt - 10));
    else if (laserPlant && r.t !== "gtceu:laser_engraver") maxPar = 1;
    else if (id === "gtceu:circuit_assembly_line") {
      const mk = [491520, 1966080, 7864320, 31457280, 125829120].indexOf(base) + 1;
      if (mk > 0) {
        maxPar = Math.max(1, 2 * (c.robotCount ?? 0));
        explain && step("\u88C5\u914D\u673A\u5668\u4EBA", "MK" + mk + " \xD7 " + (c.robotCount ?? 0));
      }
    } else if (nano) maxPar = Math.min(64, c.swarmCount ?? 1) * 2 ** (nano - nt);
    else if (processing) maxPar = Math.max(1, 4 * mt - 1);
    else if (!isFusion && m.multi && m.supportsParallelHatch) maxPar = c.parallelLimit;
    const stock = c.availableCrafts || Infinity;
    const powerCap = Math.floor(budget / eu);
    const par = Math.max(1, Math.min(maxPar, powerCap, stock));
    if (maxPar > 1 || stock < Infinity)
      explain && step("\u5E76\u884C\u9650\u5236", "\u673A\u5668 " + maxPar + " \xB7 \u4F9B\u7535 " + powerCap + (stock < Infinity ? " \xB7 \u6BCF\u6279 " + stock : "") + " \u2192 " + par);
    eu *= par;
    if (par > 1) explain && step("\u5E76\u884C", par + " \u8DEF \xB7 \u8D85\u9891\u524D " + formatExactInt(eu) + " EU/t");
    if (fixedDurMulti) {
      p.actualEUt = eu;
      p.cwuPerSec *= par;
      explain && step("\u56FA\u5B9A\u65F6\u957F", "\u6B64\u673A\u578B\u8D85\u9891\u4E0D\u7F29\u51CF\u8017\u65F6 \xB7 " + formatExactInt(eu) + " EU/t \xB7 " + ticks + " t");
      return finish(ticks, par, 1);
    }
    const recipeOC = getTierForVoltage(eu);
    const limit = special || eu <= 8 ? Math.max(0, fakeTier(budget) - Math.max(1, recipeOC)) : Infinity;
    const factor = isFusion ? 2 : 4;
    const speed = nano ? 2 ** (1 + nano - nt) : ebf || chem || profile === "perfect_subtick" || profile === "perfect" ? 4 : 2;
    const subtick = !isFusion && !nano && !cracker && !pyro && !(laserPlant && r.t !== "gtceu:laser_engraver") && m.multi && (ebf || profile !== "standard" && profile !== "perfect");
    let sub = 1, beforeSub = eu;
    while (p.ocCount < limit && eu * factor <= budget && sub < INT_MAX) {
      if (sub > 1 || ticks / speed < 1) {
        if (!subtick) break;
        if (sub === 1) beforeSub = eu;
        sub *= speed;
      } else ticks /= speed;
      eu *= factor;
      p.ocCount++;
      if (speed === factor) p.perfectOcCount++;
    }
    eu = Math.floor(eu * Math.min(1, INT_MAX / sub));
    sub = Math.min(sub, INT_MAX);
    ticks = Math.max(1, Math.floor(ticks));
    explain && step("\u8D85\u9891", p.ocCount + " \u6B21 \xB7 \u529F\u7387 \xD7" + factor + " / \u65F6\u95F4 \xF7" + speed + " \xB7 Subtick \xD7" + sub);
    if (ebf) {
      const reductions = Math.floor((temp - required) / 900);
      let mul = 1;
      for (let i = 0; i < reductions; i++) mul *= 0.95;
      eu = Math.max(1, Math.floor(eu * mul));
      beforeSub = Math.max(1, Math.floor(beforeSub * mul));
      explain && step("\u7089\u6E29\u8282\u80FD", "\u8D85\u9891\u540E \xD7 0.95 ^ " + reductions);
    }
    if (sub > 1 && par * sub > stock) {
      const applied = Math.floor(stock / par);
      const extra = Math.ceil(Math.log(applied) / Math.log(speed));
      eu = applied === 1 ? beforeSub : Math.round(factor ** extra * beforeSub * applied / sub);
      explain && step("\u6BCF\u6279\u9650\u5236", "Subtick \xD7" + sub + " \u2192 \xD7" + applied + " \xB7 " + stock + " \u5957\u53EF\u7528");
      sub = applied;
    }
    if (cracker) explain && step("\u88C2\u5316\u8282\u80FD", "\u7EBF\u5708\u7B49\u7EA7 " + coil.tier + " \xB7 \u8D85\u9891\u540E EU/t \xD7 " + Math.max(0, 100 - coil.tier * 10) + "% \xB7 \u6700\u5C11 1 EU/t");
    if (pyro) explain && step("\u70ED\u89E3\u8017\u65F6", "\u7EBF\u5708\u7B49\u7EA7 " + coil.tier + (coil.tier ? " \xB7 \xD7 2 \xF7 " + (coil.tier + 1) : " \xB7 \xD7 4 \xF7 3"));
    if (cracker) eu = Math.max(1, Math.floor(eu * (1 - coil.tier * 0.1)));
    if (pyro)
      ticks = Math.max(1, Math.floor(coil.tier === 0 ? ticks * 4 / 3 : ticks * 2 / (coil.tier + 1)));
    p.actualEUt = eu;
    p.cwuPerSec *= par * sub;
    explain && step("\u5355\u53F0", formatExactInt(eu) + " EU/t \xB7 " + ticks + " t");
    return finish(ticks, par, sub);
  }

  // core/engine/materials.ts
  function indexIngredients(catalog, recipes) {
    const tags = /* @__PURE__ */ new Map();
    const add = (tag, id) => {
      if (!catalog.items[id]) return;
      if (!tags.has(tag)) tags.set(tag, /* @__PURE__ */ new Set());
      tags.get(tag).add(id);
    };
    for (const r of recipes)
      for (const i of r.ii ?? [])
        if (i.tag) {
          add(i.tag, i.id);
          if (!r.t.startsWith("minecraft:") || r.t === "minecraft:crafting")
            for (const alt of i.alts ?? []) add(i.tag, alt);
        }
    const alias = {
      "forge:rods/wood": ["stick"],
      "forge:gravel": ["gravel"],
      "forge:basalt": ["basalt"],
      "forge:gems/nether_quartz": ["quartz"],
      "forge:storage_blocks/nether_quartz": ["quartz_block"],
      "forge:gems/lapis": ["lapis_lazuli"],
      "forge:gems/amethyst": ["amethyst_shard"],
      "forge:dusts/blaze": ["blaze_powder"],
      "forge:ender_pearls": ["ender_pearl"],
      "forge:nether_stars": ["nether_star"],
      "forge:slimeballs": ["slime_ball"],
      "forge:feathers": ["feather"],
      "forge:seeds": ["wheat_seeds", "beetroot_seeds", "melon_seeds", "pumpkin_seeds"],
      "ae2:all_nether_quartz": ["quartz"],
      "forge:glass_panes": ["glass_pane"]
    };
    for (const [tag, ids2] of Object.entries(alias)) for (const id of ids2) add(tag, "minecraft:" + id);
    for (const [tag, id] of Object.entries({
      "forge:marble": "gtceu:marble",
      "forge:granite_red": "gtceu:red_granite",
      "forge:storage_blocks/granite_red": "gtceu:red_granite",
      "forge:storage_blocks/infinity": "avaritia:infinity",
      "forge:ingots/wax": "minecraft:honeycomb",
      "forge:storage_blocks/wax": "minecraft:honeycomb_block",
      "ae2:all_quartz_dust": "ae2:certus_quartz_dust",
      "ae2:metal_ingots": "minecraft:iron_ingot",
      "forge:plates": "gtceu:iron_plate",
      "forge:nuggets": "minecraft:iron_nugget",
      "forge:tiny_dusts": "gtceu:tiny_iron_dust",
      "forge:small_dusts": "gtceu:small_iron_dust"
    }))
      add(tag, id);
    const forms = {
      flawed_gems: "flawed_@_gem",
      chipped_gems: "chipped_@_gem",
      lenses: "@_glass_lens",
      storage_blocks: "@_block",
      ingots: "@_ingot",
      plates: "@_plate",
      dense_plates: "dense_@_plate",
      double_plates: "double_@_plate",
      rods: "@_rod",
      "rods/long": "long_@_rod",
      dusts: "@_dust",
      small_dusts: "small_@_dust",
      tiny_dusts: "tiny_@_dust",
      nuggets: "@_nugget",
      gears: "@_gear",
      small_gears: "small_@_gear",
      frames: "@_frame",
      hot_ingots: "hot_@_ingot",
      small_springs: "small_@_spring"
    };
    const PLANKS = /* @__PURE__ */ new Set([
      "minecraft:oak_planks",
      "minecraft:spruce_planks",
      "minecraft:birch_planks",
      "minecraft:jungle_planks",
      "minecraft:acacia_planks",
      "minecraft:dark_oak_planks",
      "minecraft:cherry_planks",
      "minecraft:mangrove_planks",
      "minecraft:bamboo_planks",
      "minecraft:crimson_planks",
      "minecraft:warped_planks"
    ]);
    for (const id of Object.keys(catalog.items)) {
      if (id.startsWith("gtceu:")) {
        if (id.endsWith("_plate")) {
          if (!id.startsWith("gtceu:dense_") && !id.startsWith("gtceu:double_")) add("forge:plates", id);
        } else if (id.endsWith("_dust")) {
          if (id.startsWith("gtceu:tiny_")) add("forge:tiny_dusts", id);
          else if (id.startsWith("gtceu:small_")) add("forge:small_dusts", id);
        } else if (id.endsWith("_nugget")) {
          add("forge:nuggets", id);
        } else if (id.endsWith("_crowbar")) {
          add("forge:tools/crowbars", id);
        }
      } else if (id.startsWith("minecraft:")) {
        if (PLANKS.has(id)) add("minecraft:planks", id);
        else if (id.endsWith("_stained_glass")) add("forge:stained_glass", id);
        else if (id.endsWith("_stained_glass_pane")) add("forge:stained_glass_panes", id);
        else if (id.endsWith("_concrete")) add("forge:storage_blocks/concrete", id);
      } else if (id.startsWith("kubejs:") && id.endsWith("_essence") && id !== "kubejs:space_essence") {
        add("kubjes:vein_essence", id);
      }
    }
    const tagChoicesCache = /* @__PURE__ */ new Map();
    const getChoices = (tag) => {
      let arr = tagChoicesCache.get(tag);
      if (!arr) {
        const set = tags.get(tag);
        arr = set ? Array.from(set) : [];
        tagChoicesCache.set(tag, arr);
      }
      return arr;
    };
    for (const r of recipes) {
      const ii = r.ii;
      if (!ii || r.t === "minecraft:smelting" || r.t === "minecraft:blasting" || r.t === "minecraft:smoking" || r.t === "minecraft:campfire_cooking") continue;
      for (let idx = 0; idx < ii.length; idx++) {
        const i = ii[idx];
        const tag = i.tag ?? (i.id.charCodeAt(0) === 35 ? i.id.slice(1) : "");
        if (!tag) continue;
        if (i.id.charCodeAt(0) === 35 && tag.startsWith("forge:")) {
          const p = tag.lastIndexOf("/");
          const form = forms[tag.slice(6, p)];
          if (form) {
            const suffix = form.replace("@", tag.slice(p + 1));
            const prevSize = tags.get(tag)?.size ?? 0;
            add(tag, "gtceu:" + suffix);
            add(tag, "gtladditions:" + suffix);
            add(tag, "avaritia:" + suffix);
            add(tag, "kubejs:" + suffix);
            if ((tags.get(tag)?.size ?? 0) !== prevSize) tagChoicesCache.delete(tag);
          }
        }
        const choices = getChoices(tag);
        if (i.id.charCodeAt(0) === 35 && choices.length) {
          i.tag = tag;
          i.id = choices[0];
          i.inferred = true;
        }
        if (choices.length > 1) i.alts = choices;
      }
    }
  }
  function resolveInputs(recipe, cfg) {
    if (!recipe || !cfg.inputChoices) return recipe;
    return {
      ...recipe,
      ii: recipe.ii?.map((ing, index) => {
        const id = cfg.inputChoices?.[index];
        return id && ing.alts?.includes(id) ? { ...ing, id, inferred: false } : ing;
      })
    };
  }
  function applyWorldTags(catalog, recipes, recipesByInput, tagMap) {
    if (!tagMap) return 0;
    const normalized = /* @__PURE__ */ new Map();
    for (const [tag, rawIds] of Object.entries(tagMap)) {
      if (!Array.isArray(rawIds) || rawIds.length < 2) continue;
      const valid = [];
      const seen = /* @__PURE__ */ new Set();
      for (let k = 0; k < rawIds.length; k++) {
        const id = rawIds[k];
        if (catalog.items[id] && !seen.has(id)) {
          seen.add(id);
          valid.push(id);
        }
      }
      if (valid.length > 1) normalized.set(tag, valid);
    }
    if (normalized.size === 0) return 0;
    let addedLinks = 0;
    const pushUnique = (key2, r) => {
      let arr = recipesByInput.get(key2);
      if (!arr) {
        recipesByInput.set(key2, [r]);
        addedLinks++;
      } else if (!arr.includes(r)) {
        arr.push(r);
        addedLinks++;
      }
    };
    for (let idx = 0; idx < recipes.length; idx++) {
      const r = recipes[idx];
      const ii = r.ii;
      if (!ii || r.t === "minecraft:smelting" || r.t === "minecraft:blasting" || r.t === "minecraft:smoking" || r.t === "minecraft:campfire_cooking") {
        continue;
      }
      for (let j = 0; j < ii.length; j++) {
        const ing = ii[j];
        const tag = ing.tag ?? (ing.id.charCodeAt(0) === 35 ? ing.id.slice(1) : "");
        if (!tag) continue;
        const live = normalized.get(tag);
        if (!live) continue;
        const merged = [];
        const seen = /* @__PURE__ */ new Set();
        const push = (id) => {
          if (catalog.items[id] && !seen.has(id)) {
            seen.add(id);
            merged.push(id);
          }
        };
        push(ing.id);
        if (ing.alts) {
          for (let k = 0; k < ing.alts.length; k++) push(ing.alts[k]);
        }
        for (let k = 0; k < live.length; k++) push(live[k]);
        if (ing.id.charCodeAt(0) === 35 && merged.length > 0) {
          ing.tag = tag;
          ing.id = merged[0];
        }
        if (ing.inferred) ing.inferred = false;
        if (merged.length > 1 && (!ing.alts || merged.length !== ing.alts.length)) {
          ing.alts = merged;
          for (let k = 0; k < merged.length; k++) {
            pushUnique("item:" + merged[k], r);
          }
        }
      }
    }
    return addedLinks;
  }

  // core/engine/lpSolver.ts
  var EPS = 1e-7;
  function resourceKey(kind, id) {
    return `${kind}:${id}`;
  }
  function parseResourceKey(key2) {
    if (key2.startsWith("fluid:")) {
      return { kind: "fluid", id: key2.slice(6) };
    }
    return { kind: "item", id: key2.startsWith("item:") ? key2.slice(5) : key2 };
  }
  function solveProductionPlan(plan, ctx, opts) {
    const warnings = [];
    const voidedSet = new Set(plan.voidedResources ?? []);
    const solveMode = plan.solveMode === "capacity" ? "capacity" : "balance";
    const capacityMode = solveMode === "capacity";
    const enforceBuiltCaps = capacityMode || !!opts?.respectBuiltCaps;
    const machineNodes = plan.nodes.filter(
      (n) => n.data.nodeType === "machine"
    );
    const utilityNodes = plan.nodes.filter(
      (n) => n.data.nodeType === "utility"
    );
    if (!machineNodes.length && !utilityNodes.length && !plan.targets?.length) {
      return {
        status: "empty",
        solveMode,
        basis: {
          kind: capacityMode ? "capacity" : "preview",
          label: capacityMode ? "\u6309\u5DF2\u5EFA\u7B97\u4EA7\u80FD" : "\u65E0\u76EE\u6807\u9884\u89C8",
          detail: "\u753B\u5E03\u6682\u65E0\u5DE5\u5E8F",
          targetKeys: [],
          targets: [],
          pinnedNodeIds: [],
          cappedNodeIds: []
        },
        nodes: {},
        edges: {},
        resources: [],
        netInputs: [],
        netOutputs: [],
        peakEUt: 0,
        totalEUtConsumed: 0,
        totalEUtGenerated: 0,
        netEUt: 0,
        totalCwu: 0,
        totalMachineCount: 0,
        warnings: []
      };
    }
    const nodeRatesMap = /* @__PURE__ */ new Map();
    const allResourceKeys = /* @__PURE__ */ new Set();
    const plannedOutputs = /* @__PURE__ */ new Set();
    const producersOf = /* @__PURE__ */ new Map();
    const consumersOf = /* @__PURE__ */ new Map();
    const addResTracker = (map, rKey, nodeId) => {
      let set = map.get(rKey);
      if (!set) {
        set = /* @__PURE__ */ new Set();
        map.set(rKey, set);
      }
      set.add(nodeId);
    };
    for (const node of machineNodes) {
      const cfg = node.data;
      const recipe = resolveInputs(ctx.recipesById.get(cfg.recipeId), cfg);
      if (!recipe) {
        warnings.push(`\u8282\u70B9 ${node.id} \u5F15\u7528\u7684\u914D\u65B9 ${cfg.recipeId} \u672A\u627E\u5230`);
        continue;
      }
      for (const o of recipe.io ?? []) plannedOutputs.add(resourceKey("item", o.id));
      for (const o of recipe.fo ?? []) plannedOutputs.add(resourceKey("fluid", o.id));
      const machine = ctx.machinesById.get(cfg.machineId);
      const physics = computeMachinePhysics(recipe, machine, cfg);
      if (cfg.voltageTier > (plan.maxTier ?? 14) || machine?.supportsParallelHatch && machine.ocProfile !== "processing_plant" && !machine.id.includes("nano_forge") && cfg.parallelLimit > Math.max(1, 4 ** ((plan.maxTier ?? 14) - 2))) {
        physics.valid = false;
        physics.error = "\u8D85\u8FC7\u672C\u65B9\u6848\u79D1\u6280\u4E0A\u9650";
      }
      if (physics.caution) warnings.push((machine?.n || cfg.machineId) + " \xB7 " + physics.caution);
      const inPerMachine = /* @__PURE__ */ new Map();
      const outPerMachine = /* @__PURE__ */ new Map();
      const netPerMachine = /* @__PURE__ */ new Map();
      if (physics.valid && physics.craftsPerSec > 0) {
        const rate2 = physics.craftsPerSec;
        const outMul = physics.outputMultiplier ?? 1;
        for (const ing of recipe.ii ?? []) {
          const eff = effectiveIngredientAmount(ing, physics.chanceBoostTiers);
          if (eff <= 0) continue;
          const k = resourceKey("item", ing.id);
          const amt = eff * rate2;
          inPerMachine.set(k, (inPerMachine.get(k) ?? 0) + amt);
          netPerMachine.set(k, (netPerMachine.get(k) ?? 0) - amt);
          allResourceKeys.add(k);
          addResTracker(consumersOf, k, node.id);
        }
        for (const ing of recipe.fi ?? []) {
          const eff = effectiveIngredientAmount(ing, physics.chanceBoostTiers);
          if (eff <= 0) continue;
          const k = resourceKey("fluid", ing.id);
          const amt = eff * rate2;
          inPerMachine.set(k, (inPerMachine.get(k) ?? 0) + amt);
          netPerMachine.set(k, (netPerMachine.get(k) ?? 0) - amt);
          allResourceKeys.add(k);
          addResTracker(consumersOf, k, node.id);
        }
        for (const [id, amt] of Object.entries(physics.extraItems ?? {})) {
          const k = resourceKey("item", id);
          inPerMachine.set(k, (inPerMachine.get(k) ?? 0) + amt);
          netPerMachine.set(k, (netPerMachine.get(k) ?? 0) - amt);
          allResourceKeys.add(k);
          addResTracker(consumersOf, k, node.id);
        }
        for (const [id, amt] of Object.entries(physics.auxiliary ?? {})) {
          const k = resourceKey("fluid", id);
          inPerMachine.set(k, (inPerMachine.get(k) ?? 0) + amt);
          netPerMachine.set(k, (netPerMachine.get(k) ?? 0) - amt);
          allResourceKeys.add(k);
          addResTracker(consumersOf, k, node.id);
        }
        for (const out of recipe.io ?? []) {
          const eff = effectiveIngredientAmount(out, physics.chanceBoostTiers) * outMul;
          if (eff <= 0) continue;
          const k = resourceKey("item", out.id);
          const amt = eff * rate2;
          outPerMachine.set(k, (outPerMachine.get(k) ?? 0) + amt);
          netPerMachine.set(k, (netPerMachine.get(k) ?? 0) + amt);
          allResourceKeys.add(k);
          addResTracker(producersOf, k, node.id);
        }
        for (const out of recipe.fo ?? []) {
          const eff = effectiveIngredientAmount(out, physics.chanceBoostTiers) * outMul;
          if (eff <= 0) continue;
          const k = resourceKey("fluid", out.id);
          const amt = eff * rate2;
          outPerMachine.set(k, (outPerMachine.get(k) ?? 0) + amt);
          netPerMachine.set(k, (netPerMachine.get(k) ?? 0) + amt);
          allResourceKeys.add(k);
          addResTracker(producersOf, k, node.id);
        }
      } else if (!physics.valid && physics.error) {
        warnings.push(`${machine?.n ?? cfg.machineId}: ${physics.error}`);
      }
      nodeRatesMap.set(node.id, {
        nodeId: node.id,
        config: cfg,
        recipe,
        physics,
        inPerMachine,
        outPerMachine,
        netPerMachine
      });
    }
    const targetOutMap = /* @__PURE__ */ new Map();
    const targetInMap = /* @__PURE__ */ new Map();
    const sum = (m, k, v) => m.set(k, (m.get(k) ?? 0) + v);
    for (const t of plan.targets ?? []) {
      allResourceKeys.add(t.key);
      sum(t.mode === "output" ? targetOutMap : targetInMap, t.key, t.ratePerSec);
    }
    let utilityGeneratedEUt = 0;
    const sources = /* @__PURE__ */ new Map();
    const sinks = /* @__PURE__ */ new Map();
    const utilities = new Map(utilityNodes.map((n) => [n.id, n.data]));
    for (const { id, data: d } of utilityNodes) {
      if (d.resourceKind === "power") {
        if (d.utilityKind === "generator") utilityGeneratedEUt += d.ratePerSec;
        continue;
      }
      const k = resourceKey(d.resourceKind, d.resourceId);
      allResourceKeys.add(k);
      if (d.utilityKind === "sink") voidedSet.add(k);
      if (d.utilityKind === "target") {
        sum(targetOutMap, k, d.ratePerSec);
        sinks.set(k, [...sinks.get(k) ?? [], id]);
      }
      if (d.utilityKind === "source") sources.set(k, [...sources.get(k) ?? [], id]);
      if (d.utilityKind === "source") sum(targetInMap, k, d.ratePerSec);
    }
    const constraints = /* @__PURE__ */ new Map();
    const variables = /* @__PURE__ */ new Map();
    function variable(id, cost = 0) {
      const column = /* @__PURE__ */ new Map([["cost", cost]]);
      variables.set(id, column);
      return column;
    }
    const valid = [...nodeRatesMap.values()].filter((n) => n.physics.valid);
    const pinnedNodes = valid.filter((n) => n.config.pinnedCount != null);
    const cappedNodes = valid.filter((n) => n.config.builtCount != null);
    const preview = !capacityMode && !targetOutMap.size && !pinnedNodes.length;
    const anchors = [...valid].reverse();
    const anchor = anchors.find((n) => n.outPerMachine.size > 0 && [...n.outPerMachine.keys()].every((k) => !consumersOf.has(k))) ?? anchors.find((n) => [...n.outPerMachine.keys()].some((k) => !consumersOf.has(k))) ?? anchors[0];
    const autoPreviewNodeId = preview ? anchor?.nodeId : void 0;
    const strict = !!plan.strictEdges;
    const routedIds = /* @__PURE__ */ new Set();
    const rates = /* @__PURE__ */ new Map();
    const rowScale = (k) => k.startsWith("fluid:") ? 1e-3 : 1;
    const balance = (k, id, side) => strict ? JSON.stringify([side, id, k]) : "bal_" + k;
    const capTargets = /* @__PURE__ */ new Map();
    if (capacityMode) {
      if (targetOutMap.size > 0) {
        for (const [k, v] of targetOutMap) capTargets.set(k, v);
      } else if (anchor) {
        const terminalOuts = [...anchor.outPerMachine.entries()].filter(([k]) => !consumersOf.has(k));
        const chosen = terminalOuts.length ? terminalOuts : [...anchor.outPerMachine.entries()];
        for (const [k, v] of chosen) {
          if (v > EPS) capTargets.set(k, v);
        }
      }
    }
    let capNorm = 0;
    for (const [k, v] of capTargets) {
      capNorm = Math.max(capNorm, v * rowScale(k));
    }
    if (capNorm <= EPS) capNorm = 1;
    const capScaleCol = capacityMode && capTargets.size > 0 ? variable("cap_scale", 0) : null;
    if (capScaleCol) capScaleCol.set("cap_scale", -1);
    for (const nr of nodeRatesMap.values()) {
      const { nodeId: id, physics: p, config: cfg } = nr;
      const speed = p.valid ? p.craftsPerSec : 0;
      rates.set(id, speed || 1);
      const col = variable("m_" + id, Math.max(1e-8, (1 + Math.log1p(p.actualEUt) * 0.01) / (speed || 1)));
      const pin = !speed ? 0 : cfg.pinnedCount;
      if (pin != null || id === autoPreviewNodeId) {
        const key2 = "pin_" + id;
        constraints.set(key2, pin != null ? { equal: pin * speed } : { max: speed });
        col.set(key2, 1);
        if (pin == null && speed > 0) col.set("preview", -1 / speed);
      }
      if (enforceBuiltCaps && speed > 0 && cfg.builtCount != null) {
        const capKey = "cap_m_" + id;
        constraints.set(capKey, { max: cfg.builtCount * speed });
        col.set(capKey, 1);
      }
      if (!speed) continue;
      for (const [k, v] of nr.inPerMachine) sum(col, balance(k, id, "in"), -v / speed * rowScale(k));
      for (const [k, v] of nr.outPerMachine) sum(col, balance(k, id, "out"), v / speed * rowScale(k));
      if (capacityMode) {
        for (const [k, v] of nr.netPerMachine)
          if (capTargets.has(k)) col.set("goal_" + k, v / speed * rowScale(k));
      } else {
        for (const [k, v] of nr.netPerMachine)
          if (targetOutMap.has(k)) col.set("goal_" + k, v / speed * rowScale(k));
      }
    }
    const importIds = /* @__PURE__ */ new Map();
    const grouped = /* @__PURE__ */ new Map();
    for (const e of plan.edges) {
      const k = e.data.resourceKind === "power" ? "power" : resourceKey(e.data.resourceKind, e.data.resourceId);
      const list = grouped.get(k) ?? [];
      list.push(e);
      grouped.set(k, list);
    }
    for (const k of allResourceKeys) {
      const producers = producersOf.get(k) ?? /* @__PURE__ */ new Set();
      const consumers = consumersOf.get(k) ?? /* @__PURE__ */ new Set();
      const target = targetOutMap.get(k);
      const cap = targetInMap.get(k);
      const policy = plan.supply?.[k] ?? "auto";
      const rs = rowScale(k);
      const unit = k.startsWith("fluid:") ? 1e-3 : 1;
      const costPerScaled = unit / rs;
      if (capacityMode) {
        if (capTargets.has(k) && capScaleCol) {
          const ref = capTargets.get(k) * rs;
          constraints.set("goal_" + k, { min: 0 });
          capScaleCol.set("goal_" + k, -(ref / capNorm));
        }
      } else if (target != null) {
        const scaledTarget = target * rs;
        constraints.set("goal_" + k, { min: scaledTarget });
        const slack = variable("def_" + k);
        slack.set("goal_" + k, 1);
        slack.set("missing", 1 / Math.max(scaledTarget, 1e-6));
      }
      if (cap != null) constraints.set("cap_" + k, { max: cap * rs });
      if (!strict) constraints.set("bal_" + k, { equal: 0 });
      const canImport = target == null && !(capacityMode && capTargets.has(k)) && policy !== "internal" && (!(strict || capacityMode) || !plannedOutputs.has(k) || policy === "external" || cap != null);
      const imports = [];
      importIds.set(k, imports);
      for (const id of strict ? consumers : [""]) {
        const bal = balance(k, id, "in");
        constraints.set(bal, { equal: 0 });
        if (!canImport || !consumers.size || strict && sources.has(k)) continue;
        const name = "imp_" + JSON.stringify([k, id]);
        const col = variable(name, costPerScaled);
        imports.push(name);
        col.set(bal, 1);
        if (cap != null) col.set("cap_" + k, 1);
        if (producers.size && policy === "auto" && cap == null) col.set("makeup", costPerScaled);
      }
      for (const id of strict ? producers : [""]) {
        const bal = balance(k, id, "out");
        constraints.set(bal, { equal: 0 });
        const col = variable(
          "exp_" + JSON.stringify([k, id]),
          costPerScaled * (voidedSet.has(k) ? 1e-3 : 0.01)
        );
        col.set(bal, -1);
      }
      if (strict) {
        const endpoints = grouped.get(k) ?? [];
        for (const src of sources.get(k) ?? [])
          constraints.set("src_" + src, { max: utilities.get(src).ratePerSec * rs });
        for (const sink of sinks.get(k) ?? []) {
          const demand = utilities.get(sink).ratePerSec * rs;
          if (capacityMode && capScaleCol) {
            constraints.set("sink_" + sink, { min: 0 });
            capScaleCol.set("sink_" + sink, -(demand / capNorm));
          } else {
            constraints.set("sink_" + sink, { equal: demand });
            variable("short_" + sink).set("sink_" + sink, 1);
            variables.get("short_" + sink).set("missing", 1 / Math.max(1e-6, demand));
          }
        }
        for (const e of endpoints) {
          const fromMachine = producers.has(e.source), toMachine = consumers.has(e.target);
          if (utilities.get(e.target)?.utilityKind === "sink") continue;
          routedIds.add(e.id);
          if (!fromMachine && toMachine && canImport && sources.get(k)?.includes(e.source)) {
            const col = variable("wire_" + e.id, costPerScaled);
            col.set("src_" + e.source, 1);
            col.set(balance(k, e.target, "in"), 1);
            imports.push("wire_" + e.id);
          } else if (fromMachine && (toMachine || sinks.get(k)?.includes(e.target))) {
            const col = variable("wire_" + e.id, 1e-6);
            col.set(balance(k, e.source, "out"), -1);
            col.set(toMachine ? balance(k, e.target, "in") : "sink_" + e.target, 1);
          }
        }
      }
    }
    let maxCost = 1;
    for (const col of variables.values()) {
      const c = Math.abs(col.get("cost") ?? 0);
      if (c > maxCost) maxCost = c;
    }
    let scaleRef = 1;
    for (const [k, v] of targetOutMap) scaleRef = Math.max(scaleRef, v * rowScale(k));
    for (const [k, v] of targetInMap) scaleRef = Math.max(scaleRef, v * rowScale(k));
    const tieWeight = Math.max(1e-8, Math.min(1e-6, 1e-5 / (scaleRef * maxCost)));
    const isSolutionFeasible = (solVars) => {
      const lhsMap = /* @__PURE__ */ new Map();
      for (const [vk, vv] of solVars) {
        if (!Number.isFinite(vv) || vv < -1e-6) return false;
        const col = variables.get(vk);
        if (!col) continue;
        for (const [ck, coef] of col) {
          if (constraints.has(ck)) lhsMap.set(ck, (lhsMap.get(ck) ?? 0) + vv * coef);
        }
      }
      for (const [ck, con] of constraints) {
        const lhs = lhsMap.get(ck) ?? 0;
        if (con.equal != null) {
          const tol = Math.max(1e-5, Math.abs(con.equal) * 1e-5);
          if (Math.abs(lhs - con.equal) > tol) return false;
        }
        if (con.max != null) {
          const tol = Math.max(1e-5, Math.abs(con.max) * 1e-5);
          if (lhs > con.max + tol) return false;
        }
        if (con.min != null) {
          const tol = Math.max(1e-5, Math.abs(con.min) * 1e-5);
          if (lhs < con.min - tol) return false;
        }
      }
      return true;
    };
    const solveWithFallback = (objective) => {
      for (const precision of [1e-9, 1e-8, 1e-7]) {
        const sol = solve({ direction: "minimize", objective, constraints, variables }, { precision });
        if (sol.status === "optimal" && Number.isFinite(sol.result)) {
          if (!capacityMode || isSolutionFeasible(sol.variables)) return sol;
          continue;
        }
        if (sol.status !== "infeasible" && sol.status !== "cycled") return sol;
      }
      return solve(
        { direction: "minimize", objective, constraints, variables },
        { precision: 1e-7, checkCycles: true }
      );
    };
    const stages = capacityMode ? ["cap_scale", "makeup", "cost"] : ["missing", "preview", "makeup", "cost"];
    let solMap = /* @__PURE__ */ new Map();
    let failed = false;
    let unbounded = false;
    for (const objective of stages) {
      if (![...variables.values()].some((v) => v.has(objective))) continue;
      let objKey = objective;
      if (objective !== "cost" && objective !== "cap_scale") {
        objKey = "reg_" + objective;
        for (const col of variables.values()) {
          const main = col.get(objective) ?? 0;
          const tie = (col.get("cost") ?? 0) * tieWeight;
          if (main || tie) col.set(objKey, main + tie);
        }
      }
      let sol = solveWithFallback(objKey);
      if ((sol.status !== "optimal" || !Number.isFinite(sol.result)) && objKey !== objective) {
        sol = solveWithFallback(objective);
      }
      if (sol.status === "unbounded") {
        unbounded = true;
        warnings.push(
          capacityMode ? "\u4EA7\u80FD\u672A\u53D7\u4E0A\u9650\u7EA6\u675F\uFF1A\u8BF7\u4E3A\u5173\u952E\u5DE5\u5E8F\u8BBE\u7F6E\u5DF2\u5EFA\u53F0\u6570\uFF08\u6216\u4E00\u952E\u586B\u5165\u5F53\u524D\u5EFA\u8BAE\u53F0\u6570\uFF09\uFF0C\u6216\u8BBE\u5B9A\u539F\u6599\u4F9B\u7ED9\u4E0A\u9650" : "\u6C42\u89E3\u65E0\u754C\uFF0C\u8BF7\u68C0\u67E5\u4EA7\u7EBF\u914D\u7F6E\u4E0E\u7EA6\u675F"
        );
        break;
      }
      if (sol.status !== "optimal" || !Number.isFinite(sol.result)) {
        warnings.push("\u7EA6\u675F\u51B2\u7A81\u6216\u6C42\u89E3\u5931\u8D25\uFF08" + sol.status + "\uFF09\uFF0C\u8BF7\u68C0\u67E5\u9501\u5B9A\u53F0\u6570\u3001\u5DF2\u5EFA\u4E0A\u9650\u3001\u5916\u4F9B\u4E0A\u9650\u548C\u8FDE\u7EBF");
        failed = true;
        break;
      }
      solMap = new Map(sol.variables);
      if (objective !== "cost") {
        const trueObj = sol.variables.reduce(
          (acc, [vk, vv]) => acc + vv * (variables.get(vk)?.get(objective) ?? 0),
          0
        );
        const bound = Math.abs(trueObj) <= 1e-11 ? 0 : trueObj + Math.abs(trueObj) * 1e-8;
        constraints.set(objective, { max: bound });
      }
    }
    const rawCapScale = capacityMode && capScaleCol && !failed && !unbounded ? Math.max(0, solMap.get("cap_scale") ?? 0) : 0;
    const maxScale = capacityMode && capTargets.size > 0 ? rawCapScale / capNorm : 0;
    const reachableFromTarget = /* @__PURE__ */ new Set();
    if (capacityMode && !failed && !unbounded && maxScale <= 1e-9 && capTargets.size > 0) {
      const visitedRes = /* @__PURE__ */ new Set();
      const queue = [...capTargets.keys()];
      while (queue.length > 0) {
        const rKey = queue.shift();
        if (visitedRes.has(rKey)) continue;
        visitedRes.add(rKey);
        for (const pNodeId of producersOf.get(rKey) ?? []) {
          if (reachableFromTarget.has(pNodeId)) continue;
          reachableFromTarget.add(pNodeId);
          const pNr = nodeRatesMap.get(pNodeId);
          if (pNr) {
            for (const inKey of pNr.inPerMachine.keys()) {
              if (!visitedRes.has(inKey)) queue.push(inKey);
            }
          }
        }
      }
    }
    let hasDeficit = false;
    let peakEUt = 0;
    const solvedNodes = {};
    let totalEUtConsumed = 0;
    let totalEUtGenerated = utilityGeneratedEUt;
    let totalCwu = 0;
    let totalMachineCount = 0;
    let totalBuiltMachines = 0;
    let totalEffectiveMachines = 0;
    let totalEffectiveOnBuilt = 0;
    const bottlenecks = [];
    const grossProduced = /* @__PURE__ */ new Map();
    const grossConsumed = /* @__PURE__ */ new Map();
    const nodeLabel = (nr) => nr.config.customLabel || ctx.machinesById.get(nr.config.machineId)?.n || nr.config.machineId;
    for (const nr of nodeRatesMap.values()) {
      const count = Math.max(0, (solMap.get("m_" + nr.nodeId) ?? 0) / rates.get(nr.nodeId));
      const ceilCount = count > 0 ? Math.max(1, Math.ceil(count - 1e-8)) : 0;
      const builtCount = nr.config.builtCount ?? null;
      const activeSlots = capacityMode && builtCount != null ? builtCount : ceilCount;
      peakEUt += activeSlots * nr.physics.actualEUt;
      const nodeEUt = nr.physics.actualEUt * count;
      const nodeGenEUt = nr.physics.generatedEUt * count;
      const nodeCwu = nr.physics.cwuPerSec * activeSlots;
      totalEUtConsumed += nodeEUt;
      totalEUtGenerated += nodeGenEUt;
      totalCwu += nodeCwu;
      totalMachineCount += ceilCount;
      if (nr.physics.valid) {
        totalEffectiveMachines += count;
        if (builtCount != null) {
          totalBuiltMachines += builtCount;
          totalEffectiveOnBuilt += count;
        }
      }
      let utilization = 0;
      if (capacityMode && builtCount != null) {
        utilization = builtCount > 0 ? Math.min(1, count / builtCount) : 0;
      } else if (ceilCount > 0) {
        utilization = Math.min(1, count / ceilCount);
      }
      let isBottleneck = false;
      if (capacityMode && nr.physics.valid && !failed && !unbounded && builtCount != null) {
        if (builtCount > 0 && count >= builtCount * (1 - 1e-5)) {
          isBottleneck = true;
        } else if (builtCount === 0 && maxScale <= 1e-9 && reachableFromTarget.has(nr.nodeId)) {
          isBottleneck = true;
        }
      }
      if (isBottleneck) {
        bottlenecks.push({
          kind: "machine",
          id: nr.nodeId,
          label: nodeLabel(nr),
          utilization,
          builtCount: builtCount ?? 0
        });
      }
      const inputRates = {};
      const outputRates = {};
      for (const [rKey, perM] of nr.inPerMachine.entries()) {
        const flow = perM * count;
        inputRates[rKey] = flow;
        grossConsumed.set(rKey, (grossConsumed.get(rKey) ?? 0) + flow);
      }
      for (const [rKey, perM] of nr.outPerMachine.entries()) {
        const flow = perM * count;
        outputRates[rKey] = flow;
        grossProduced.set(rKey, (grossProduced.get(rKey) ?? 0) + flow);
      }
      let status2 = "ok";
      let statusMessage;
      if (!nr.physics.valid) {
        status2 = "underpowered";
        statusMessage = nr.physics.error;
      } else if (isBottleneck) {
        status2 = "bottleneck";
        statusMessage = builtCount === 0 ? "\u74F6\u9888 \xB7 \u5DF2\u5EFA 0 \u53F0" : `\u74F6\u9888 \xB7 \u6EE1\u8F7D 100%\uFF08\u5DF2\u5EFA ${Number((builtCount ?? 0).toPrecision(6))} \u53F0\uFF09`;
      } else if (nr.config.pinnedCount !== null && nr.config.pinnedCount !== void 0) {
        status2 = "pinned";
        statusMessage = `\u5DF2\u9501\u5B9A \xD7${nr.config.pinnedCount}\uFF08\u6EE1\u8F7D\uFF09`;
      } else if (count === 0) {
        status2 = "idle";
        statusMessage = capacityMode && builtCount === 0 ? "\u5DF2\u5EFA 0 \u53F0" : "\u5F53\u524D\u65E0\u4E0B\u6E38\u9700\u6C42";
      } else if (capacityMode && builtCount != null) {
        statusMessage = `\u5229\u7528\u7387 ${Math.round(utilization * 1e3) / 10}%\uFF08\u5DF2\u5EFA ${Number(builtCount.toPrecision(6))} \u53F0\uFF09`;
      }
      solvedNodes[nr.nodeId] = {
        nodeId: nr.nodeId,
        physics: nr.physics,
        machineCount: count,
        ceilMachineCount: ceilCount,
        builtCount,
        utilization,
        isBottleneck,
        totalEUt: nodeEUt,
        totalGeneratedEUt: nodeGenEUt,
        totalCwu: nodeCwu,
        inputRates,
        outputRates,
        status: status2,
        statusMessage
      };
    }
    const resources = [];
    const netInputs = [];
    const netOutputs = [];
    const netByKey = /* @__PURE__ */ new Map();
    for (const rKey of allResourceKeys) {
      const prod = grossProduced.get(rKey) ?? 0;
      const cons = grossConsumed.get(rKey) ?? 0;
      const net = prod - cons;
      netByKey.set(rKey, net);
      const { kind, id } = parseResourceKey(rKey);
      let euPerUnit;
      if (prod > 1e-7) {
        let weightedEuPerSec = 0;
        for (const pNodeId of producersOf.get(rKey) ?? []) {
          const sn = solvedNodes[pNodeId];
          if (sn && sn.outputRates[rKey] > 1e-7) {
            weightedEuPerSec += sn.totalEUt * 20;
          }
        }
        if (weightedEuPerSec > 0) {
          euPerUnit = weightedEuPerSec / prod;
        }
      }
      const targetRate = targetOutMap.get(rKey);
      const cap = targetInMap.get(rKey);
      const rs = rowScale(rKey);
      const imported = (importIds.get(rKey) ?? []).reduce((n, id2) => n + (solMap.get(id2) ?? 0) / rs, 0);
      const undelivered = (sinks.get(rKey) ?? []).reduce((a, n) => a + (solMap.get("short_" + n) ?? 0) / rs, 0);
      const deficit = Math.max(0, undelivered, (targetRate ?? 0) - net);
      if (targetRate != null && deficit > Math.max(1e-8, targetRate * 1e-7)) {
        hasDeficit = true;
        const label = ctx.getResourceName?.(kind, id) ?? id;
        const unitStr = kind === "fluid" ? " L/s" : " /s";
        if (capacityMode) {
          warnings.push(
            label + " \u6700\u9AD8\u51C0\u4EA7 " + Number(Math.max(0, net).toPrecision(6)) + unitStr + "\uFF0C\u8DDD\u76EE\u6807 " + Number(targetRate.toPrecision(6)) + unitStr + " \u7F3A\u53E3 " + Number(deficit.toPrecision(6)) + unitStr
          );
        } else {
          warnings.push(label + " \u76EE\u6807\u672A\u8FBE\uFF0C\u7F3A\u53E3 " + Number(deficit.toPrecision(6)) + unitStr);
        }
      }
      if (capacityMode && cap != null && !failed && !unbounded) {
        if (cap > 0 && imported >= cap * (1 - 1e-5) || cap === 0 && maxScale <= 1e-9 && consumersOf.has(rKey)) {
          bottlenecks.push({
            kind: "input",
            id: rKey,
            label: ctx.getResourceName?.(kind, id) ?? id,
            utilization: cap > 0 ? Math.min(1, imported / cap) : 0,
            limit: cap
          });
        }
      }
      const row = {
        imported,
        targetRate,
        deficit: targetRate == null ? void 0 : deficit,
        limit: cap,
        key: rKey,
        resourceKind: kind,
        resourceId: id,
        producedPerSec: prod,
        consumedPerSec: cons,
        netPerSec: net,
        euPerUnit,
        isPinnedTarget: targetOutMap.has(rKey) || targetInMap.has(rKey),
        isVoided: voidedSet.has(rKey)
      };
      resources.push(row);
      const tol = Math.max(1e-9, Math.max(prod, cons) * 1e-8);
      if (targetRate != null) netOutputs.push(row);
      else if (net < -tol || imported > tol || targetInMap.has(rKey)) {
        netInputs.push(row);
      } else if (net > tol) {
        netOutputs.push(row);
      }
    }
    if (capacityMode && !failed && !unbounded && capTargets.size > 0 && maxScale <= 1e-9 && bottlenecks.length === 0) {
      warnings.push("\u6700\u9AD8\u4EA7\u80FD\u4E3A 0\uFF1A\u8BF7\u68C0\u67E5\u8FDE\u7EBF\u3001\u5DF2\u5EFA\u53F0\u6570\uFF0C\u6216\u5C06\u9700\u8981\u5916\u90E8\u8865\u6599\u7684\u5FAA\u73AF\u8D44\u6E90\u4F9B\u6599\u7B56\u7565\u8BBE\u4E3A\u300C\u5141\u8BB8\u5916\u4F9B\u300D");
    }
    netInputs.sort((a, b) => a.netPerSec - b.netPerSec);
    netOutputs.sort((a, b) => b.netPerSec - a.netPerSec);
    const solvedEdges = {};
    for (const [k, list] of grouped) {
      const power = k === "power";
      const supply = /* @__PURE__ */ new Map(), demand = /* @__PURE__ */ new Map();
      for (const e of list) {
        const a = solvedNodes[e.source], b = solvedNodes[e.target];
        const u = utilities.get(e.source), v = utilities.get(e.target);
        supply.set(
          e.source,
          a ? power ? a.totalGeneratedEUt : a.outputRates[k] ?? 0 : u?.ratePerSec ?? 0
        );
        demand.set(
          e.target,
          b ? power ? b.totalEUt : b.inputRates[k] ?? 0 : v?.utilityKind === "sink" ? grossProduced.get(k) ?? 0 : v?.ratePerSec ?? 0
        );
        solvedEdges[e.id] = { edgeId: e.id, flowPerSec: 0 };
      }
      const apply = (e, flow) => {
        solvedEdges[e.id].flowPerSec = flow;
        supply.set(e.source, Math.max(0, supply.get(e.source) - flow));
        demand.set(e.target, Math.max(0, demand.get(e.target) - flow));
      };
      const group = (e) => power || routedIds.has(e.id) ? 0 : utilities.get(e.target)?.utilityKind === "sink" ? 2 : utilities.has(e.target) || utilities.has(e.source) ? 1 : 0;
      for (const priority of [0, 1, 2]) {
        const batch = list.filter((e) => group(e) === priority).sort((a, b) => a.id.localeCompare(b.id));
        if (!batch.length) continue;
        if (strict && !power && !priority) {
          const rs = rowScale(k);
          for (const e of batch) apply(e, (solMap.get("wire_" + e.id) ?? 0) / rs);
          continue;
        }
        const bounds = /* @__PURE__ */ new Map(), links = /* @__PURE__ */ new Map();
        for (const e of batch) {
          const a = "s_" + e.source, b = "d_" + e.target;
          bounds.set(a, { max: supply.get(e.source) });
          bounds.set(b, { max: demand.get(e.target) });
          links.set(
            e.id,
            /* @__PURE__ */ new Map([
              ["flow", 1],
              [a, 1],
              [b, 1]
            ])
          );
        }
        const routing = solve(
          { direction: "maximize", objective: "flow", constraints: bounds, variables: links },
          { precision: 1e-10 }
        );
        const routed = new Map(routing.variables);
        for (const e of batch) apply(e, routed.get(e.id) ?? 0);
      }
      for (const e of list)
        solvedEdges[e.id].isBottleneck = (demand.get(e.target) ?? 0) > 1e-5 && !!solvedNodes[e.target];
    }
    const fmtRate = (k, v) => Number(v.toPrecision(6)) + (k.startsWith("fluid:") ? " L/s" : " /s");
    const basisTargets = [...targetOutMap.entries()].map(([k, ratePerSec]) => {
      const { kind, id } = parseResourceKey(k);
      return { key: k, resourceKind: kind, resourceId: id, ratePerSec };
    });
    const pinnedNodeIds = pinnedNodes.map((n) => n.nodeId);
    const cappedNodeIds = cappedNodes.map((n) => n.nodeId);
    let capacitySummary;
    if (capacityMode) {
      const primaryOutputs = [...capTargets.keys()].map((k) => {
        const { kind, id } = parseResourceKey(k);
        const net = Math.max(0, netByKey.get(k) ?? 0);
        const targetRate = targetOutMap.get(k);
        const deficit = targetRate == null ? void 0 : Math.max(0, targetRate - net);
        return { key: k, resourceKind: kind, resourceId: id, ratePerSec: net, targetRate, deficit };
      });
      capacitySummary = {
        maxScale,
        totalBuiltMachines,
        totalEffectiveMachines,
        avgUtilization: totalBuiltMachines > 0 ? Math.min(1, totalEffectiveOnBuilt / totalBuiltMachines) : 0,
        primaryOutputs,
        bottlenecks,
        unbounded: unbounded || void 0
      };
    }
    let basis;
    if (capacityMode) {
      const primaryDesc = capacitySummary?.primaryOutputs.length ? capacitySummary.primaryOutputs.slice(0, 2).map((o) => (ctx.getResourceName?.(o.resourceKind, o.resourceId) ?? o.resourceId) + " " + fmtRate(o.key, o.ratePerSec)).join("\uFF0C") + (capacitySummary.primaryOutputs.length > 2 ? ` \u7B49 ${capacitySummary.primaryOutputs.length} \u9879` : "") : "\u65E0\u53EF\u6700\u5927\u5316\u4EA7\u7269";
      const bDesc = unbounded ? "\u4EA7\u80FD\u672A\u8BBE\u4E0A\u9650" : bottlenecks.length ? "\u74F6\u9888: " + bottlenecks.slice(0, 2).map((b) => b.label).join("\u3001") + (bottlenecks.length > 2 ? ` \u7B49${bottlenecks.length}\u5904` : "") : "\u65E0\u660E\u663E\u74F6\u9888";
      basis = {
        kind: "capacity",
        label: "\u6309\u5DF2\u5EFA\u7B97\u4EA7\u80FD",
        detail: `\u5DF2\u5EFA ${Number(totalBuiltMachines.toPrecision(6))} \u53F0 \xB7 \u6700\u9AD8 ${primaryDesc} \xB7 ${bDesc}`,
        targetKeys: [...capTargets.keys()],
        targets: basisTargets,
        pinnedNodeIds,
        cappedNodeIds
      };
    } else if (basisTargets.length > 0 && pinnedNodeIds.length > 0) {
      const firstT = basisTargets[0];
      const firstP = pinnedNodes[0];
      basis = {
        kind: "target_and_pinned",
        label: "\u76EE\u6807+\u6EE1\u8F7D\u9501\u5B9A",
        detail: `\u76EE\u6807 ${ctx.getResourceName?.(firstT.resourceKind, firstT.resourceId) ?? firstT.resourceId} ${fmtRate(firstT.key, firstT.ratePerSec)} + \u9501\u5B9A ${nodeLabel(firstP)} \xD7${firstP.config.pinnedCount}`,
        targetKeys: basisTargets.map((t) => t.key),
        targets: basisTargets,
        pinnedNodeIds,
        cappedNodeIds
      };
    } else if (basisTargets.length > 0) {
      const tDesc = basisTargets.slice(0, 2).map((t) => `${ctx.getResourceName?.(t.resourceKind, t.resourceId) ?? t.resourceId} ${fmtRate(t.key, t.ratePerSec)}`).join("\uFF0C") + (basisTargets.length > 2 ? ` \u7B49 ${basisTargets.length} \u9879` : "");
      basis = {
        kind: "target",
        label: "\u6309\u76EE\u6807\u4EA7\u91CF",
        detail: "\u76EE\u6807\u4EA7\u91CF: " + tDesc,
        targetKeys: basisTargets.map((t) => t.key),
        targets: basisTargets,
        pinnedNodeIds,
        cappedNodeIds
      };
    } else if (pinnedNodeIds.length > 0) {
      const pDesc = pinnedNodes.slice(0, 2).map((n) => `${nodeLabel(n)} \xD7${n.config.pinnedCount}`).join("\uFF0C") + (pinnedNodes.length > 2 ? ` \u7B49 ${pinnedNodes.length} \u53F0` : "");
      basis = {
        kind: "pinned",
        label: "\u6309\u6EE1\u8F7D\u9501\u5B9A",
        detail: "\u6EE1\u8F7D\u9501\u5B9A: " + pDesc,
        targetKeys: [],
        targets: [],
        pinnedNodeIds,
        cappedNodeIds
      };
    } else {
      const anchorName = anchor ? nodeLabel(anchor) : "\u672B\u7AEF\u5DE5\u5E8F";
      basis = {
        kind: "preview",
        label: "\u65E0\u76EE\u6807\u9884\u89C8",
        detail: `\u65E0\u76EE\u6807\u9884\u89C8\uFF08\u672B\u7AEF ${anchorName} \u6700\u591A 1 \u53F0\uFF09`,
        targetKeys: [],
        targets: [],
        pinnedNodeIds,
        cappedNodeIds,
        previewNodeId: autoPreviewNodeId
      };
    }
    const status = unbounded ? "unbounded" : failed ? "infeasible" : hasDeficit || warnings.length ? "feasible" : "optimal";
    const message = capacityMode ? basis.detail : autoPreviewNodeId ? "\u81EA\u52A8\u9884\u89C8\u6A21\u5F0F\uFF08\u672B\u7AEF\u6700\u591A 1 \u53F0\uFF0C\u53D7\u4F9B\u7ED9\u4E0A\u9650\u7EA6\u675F\uFF09\xB7 \u70B9\u51FB\u5DE6\u4FA7\u603B\u89C8\u680F\u300C\u8BBE\u5B9A\u300D\u6216\u9501\u5B9A\u673A\u5668\u6570\u5373\u53EF\u6309\u9700\u914D\u5E73" : void 0;
    return {
      status,
      solveMode,
      basis,
      capacity: capacitySummary,
      message,
      nodes: solvedNodes,
      edges: solvedEdges,
      resources,
      netInputs,
      netOutputs,
      peakEUt,
      totalEUtConsumed,
      totalEUtGenerated,
      netEUt: totalEUtConsumed - totalEUtGenerated,
      totalCwu,
      totalMachineCount,
      warnings
    };
  }

  // core/engine/expansion.ts
  var EPS2 = 1e-6;
  var CAT_ORDER = {
    machine: 0,
    energy: 1,
    laser: 2,
    maintenance: 3,
    coil: 4,
    parallel: 5
  };
  function snapshotInstalledBaseline(cfg) {
    return {
      machineId: cfg.machineId,
      voltageTier: cfg.voltageTier,
      amps: cfg.amps,
      hatchCount: cfg.hatchCount,
      parallelLimit: cfg.parallelLimit,
      coilIndex: cfg.coilIndex,
      coilCount: cfg.coilCount,
      energyHatchId: cfg.energyHatchId ?? null,
      energyHatchCount: cfg.energyHatchCount ?? 0,
      energyHatches: cfg.energyHatches ? cfg.energyHatches.map((s) => ({ ...s })) : null,
      laserHatchId: cfg.laserHatchId ?? null,
      laserHatchCount: cfg.laserHatchCount ?? 0,
      laserHatches: cfg.laserHatches ? cfg.laserHatches.map((s) => ({ ...s })) : null,
      maintenanceHatchId: cfg.maintenanceHatchId ?? null,
      maintenanceHatchCount: cfg.maintenanceHatchCount ?? 0,
      maintenanceDurationMultiplier: cfg.maintenanceDurationMultiplier,
      energyLinked: cfg.energyLinked ? { ...cfg.energyLinked } : null,
      energyLinkedHatches: cfg.energyLinkedHatches ? cfg.energyLinkedHatches.map((s) => ({ ...s })) : null,
      laserLinked: cfg.laserLinked ? { ...cfg.laserLinked } : null,
      laserLinkedHatches: cfg.laserLinkedHatches ? cfg.laserLinkedHatches.map((s) => ({ ...s })) : null
    };
  }
  function applyBaselineToConfig(cfg, base) {
    return {
      ...cfg,
      machineId: base.machineId,
      voltageTier: base.voltageTier,
      amps: base.amps,
      hatchCount: base.hatchCount ?? 1,
      parallelLimit: base.parallelLimit,
      coilIndex: base.coilIndex,
      coilCount: base.coilCount,
      energyHatchId: base.energyHatchId ?? null,
      energyHatchCount: base.energyHatchCount ?? 0,
      energyHatches: base.energyHatches ? base.energyHatches.map((s) => ({ ...s })) : null,
      laserHatchId: base.laserHatchId ?? null,
      laserHatchCount: base.laserHatchCount ?? 0,
      laserHatches: base.laserHatches ? base.laserHatches.map((s) => ({ ...s })) : null,
      maintenanceHatchId: base.maintenanceHatchId ?? null,
      maintenanceHatchCount: base.maintenanceHatchCount ?? 0,
      maintenanceDurationMultiplier: base.maintenanceDurationMultiplier,
      energyLinked: base.energyLinked ? { ...base.energyLinked } : null,
      energyLinkedHatches: base.energyLinkedHatches ? base.energyLinkedHatches.map((s) => ({ ...s })) : null,
      laserLinked: base.laserLinked ? { ...base.laserLinked } : null,
      laserLinkedHatches: base.laserLinkedHatches ? base.laserLinkedHatches.map((s) => ({ ...s })) : null
    };
  }
  function getMachinePartsSpec(cfg, machine, dataset) {
    const parts = [];
    if (cfg.machineId) {
      parts.push({ id: cfg.machineId, category: "machine", perMachine: 1 });
    }
    const m = machine ? machineRules(machine) : void 0;
    if (!m?.multi) return parts;
    if (m.supportsParallelHatch && structures[m.id]?.[5] && cfg.parallelLimit > 1) {
      const ph = parallelHatch(cfg.parallelLimit);
      if (ph && dataset.catalog.items[ph]) {
        parts.push({ id: ph, category: "parallel", perMachine: 1 });
      }
    }
    for (const s of getConfiguredHatches(cfg, "energy")) {
      parts.push({ id: s.id, category: "energy", perMachine: s.count });
    }
    for (const s of getConfiguredHatches(cfg, "laser")) {
      parts.push({ id: s.id, category: "laser", perMachine: s.count });
    }
    if (cfg.maintenanceHatchId && (cfg.maintenanceHatchCount ?? 0) > 0) {
      parts.push({
        id: cfg.maintenanceHatchId,
        category: "maintenance",
        perMachine: cfg.maintenanceHatchCount
      });
    }
    const coilObj = GTL_COILS[cfg.coilIndex] ?? GTL_COILS[0];
    const coilBlocks = cfg.coilCount != null ? cfg.coilCount : m.supportsCoil ? defaultCoilCount(m) : 0;
    if (m.supportsCoil && coilBlocks > 0 && coilObj) {
      parts.push({ id: coilObj.itemId, category: "coil", perMachine: coilBlocks });
    }
    return parts;
  }
  function isConfigHardwareChanged(oldCfg, newCfg) {
    return oldCfg.machineId !== newCfg.machineId || oldCfg.voltageTier !== newCfg.voltageTier || oldCfg.amps !== newCfg.amps || (oldCfg.hatchCount ?? 1) !== (newCfg.hatchCount ?? 1) || oldCfg.parallelLimit !== newCfg.parallelLimit || oldCfg.coilIndex !== newCfg.coilIndex || (oldCfg.coilCount ?? 0) !== (newCfg.coilCount ?? 0) || !sameHatchSlots(getConfiguredHatches(oldCfg, "energy"), getConfiguredHatches(newCfg, "energy")) || !sameHatchSlots(getConfiguredHatches(oldCfg, "laser"), getConfiguredHatches(newCfg, "laser")) || (oldCfg.maintenanceHatchId ?? null) !== (newCfg.maintenanceHatchId ?? null) || (oldCfg.maintenanceHatchCount ?? 0) !== (newCfg.maintenanceHatchCount ?? 0) || Math.abs((oldCfg.maintenanceDurationMultiplier ?? 1) - (newCfg.maintenanceDurationMultiplier ?? 1)) > 1e-6;
  }
  function describeHardwareUpgrade(oldCfg, newCfg) {
    const parts = [];
    if (oldCfg.voltageTier !== newCfg.voltageTier || oldCfg.amps !== newCfg.amps) {
      parts.push(
        `${getTierName(oldCfg.voltageTier)} ${formatAmpsBadge(oldCfg.amps)} \u2192 ${getTierName(newCfg.voltageTier)} ${formatAmpsBadge(newCfg.amps)}`
      );
    }
    if (oldCfg.parallelLimit !== newCfg.parallelLimit) {
      parts.push(`\u5E76\u884C\u4E0A\u9650 ${oldCfg.parallelLimit} \u2192 ${newCfg.parallelLimit}`);
    }
    if (oldCfg.coilIndex !== newCfg.coilIndex) {
      const oc = GTL_COILS[oldCfg.coilIndex]?.name ?? String(oldCfg.coilIndex);
      const nc = GTL_COILS[newCfg.coilIndex]?.name ?? String(newCfg.coilIndex);
      parts.push(`${oc} \u2192 ${nc}`);
    }
    if (Math.abs((oldCfg.maintenanceDurationMultiplier ?? 1) - (newCfg.maintenanceDurationMultiplier ?? 1)) > 1e-6) {
      parts.push(`\u7EF4\u62A4\u8017\u65F6 ${oldCfg.maintenanceDurationMultiplier ?? 1}\xD7 \u2192 ${newCfg.maintenanceDurationMultiplier ?? 1}\xD7`);
    }
    if (!parts.length && (!sameHatchSlots(getConfiguredHatches(oldCfg, "energy"), getConfiguredHatches(newCfg, "energy")) || !sameHatchSlots(getConfiguredHatches(oldCfg, "laser"), getConfiguredHatches(newCfg, "laser")))) {
      parts.push("\u66F4\u6362\u4F9B\u7535\u4ED3\u5BA4");
    }
    return parts.length ? parts.join(" \xB7 ") : void 0;
  }
  function computeBomDiffAndFull(steps, dataset, confirmReuseRemoved) {
    const craftMap = /* @__PURE__ */ new Map();
    const reuseMap = /* @__PURE__ */ new Map();
    const removedMap = /* @__PURE__ */ new Map();
    const fullMap = /* @__PURE__ */ new Map();
    const missingWarnings = {};
    const uncoveredNotes = [
      "\u672A\u8986\u76D6\u7ED3\u6784\u4EF6\uFF1A\u591A\u65B9\u5757\u5916\u58F3\u65B9\u5757\u3001\u6846\u67B6\u3001\u8F93\u5165/\u8F93\u51FA\u603B\u7EBF\u3001\u8F93\u5165/\u8F93\u51FA\u4ED3\u3001\u6D88\u58F0\u4ED3\u53CA\u5916\u90E8\u7BA1\u9053\u7EBF\u7F06\u672A\u8BA1\u5165\uFF0C\u8BF7\u5728\u6E38\u620F\u5185\u7ED3\u5408\u591A\u65B9\u5757\u9884\u89C8\u51C6\u5907\u3002"
    ];
    const pushEntry = (map, category, id, count, src) => {
      if (!id || count <= 0) return;
      const key2 = `${category}|${id}`;
      const existing = map.get(key2);
      if (existing) {
        existing.count += count;
        existing.sources.push(src);
      } else {
        map.set(key2, {
          id,
          name: dataset.getResourceName("item", id),
          category,
          count,
          sources: [src],
          traceText: ""
        });
      }
    };
    for (const st of steps) {
      const oldM = dataset.machinesById.get(st.oldCfg.machineId);
      const newM = dataset.machinesById.get(st.newCfg.machineId);
      const mRules = newM ? machineRules(newM) : void 0;
      const oldCount = Math.max(0, Math.round(st.oldCount));
      const newCount = Math.max(0, Math.round(st.newCount));
      const machineDelta = Math.max(0, newCount - oldCount);
      const upgraded = isConfigHardwareChanged(st.oldCfg, st.newCfg);
      const cleanCfg = { ...st.newCfg, ...validParts(dataset.catalog, newM, st.newCfg, dataset.recipesById.get(st.newCfg.recipeId)) };
      if (mRules?.multi && (newCount > 0 || machineDelta > 0)) {
        const missingParts = [];
        const hasPowerHatch = getConfiguredHatches(cleanCfg, "energy").length > 0 || getConfiguredHatches(cleanCfg, "laser").length > 0;
        if (!hasPowerHatch && (structures[mRules.id]?.[0] || structures[mRules.id]?.[1])) missingParts.push("\u9002\u914D\u7684\u4F9B\u7535\u4ED3");
        if (mRules.supportsCoil && !(st.newCfg.coilCount && st.newCfg.coilCount > 0)) {
          missingParts.push("\u5355\u673A\u7EBF\u5708\u5757\u6570\uFF08\u5DF2\u6309\u63A8\u8350\u7ED3\u6784\u6570\u6838\u7B97\u6216\u53EF\u4E00\u952E\u914D\u4ED3\uFF09");
        }
        if (missingParts.length > 0) {
          missingWarnings[st.nodeId] = `\u672A\u663E\u5F0F\u914D\u7F6E ${missingParts.join("\u3001")}`;
        }
      }
      const oldSpecs = oldCount > 0 ? getMachinePartsSpec(st.oldCfg, oldM, dataset) : [];
      const newSpecs = newCount > 0 ? getMachinePartsSpec(cleanCfg, newM, dataset) : [];
      for (const sp of newSpecs) {
        const qty = newCount * sp.perMachine;
        pushEntry(fullMap, sp.category, sp.id, qty, {
          nodeId: st.nodeId,
          stepName: st.stepName,
          recipeId: st.recipeId,
          machineDelta: newCount,
          count: qty
        });
      }
      const oldByKey = /* @__PURE__ */ new Map();
      for (const sp of oldSpecs) {
        const k = `${sp.category}|${sp.id}`;
        const prev = oldByKey.get(k);
        oldByKey.set(k, { spec: sp, qty: (prev?.qty ?? 0) + oldCount * sp.perMachine });
      }
      const newByKey = /* @__PURE__ */ new Map();
      for (const sp of newSpecs) {
        const k = `${sp.category}|${sp.id}`;
        const prev = newByKey.get(k);
        newByKey.set(k, { spec: sp, qty: (prev?.qty ?? 0) + newCount * sp.perMachine });
      }
      const allKeys = /* @__PURE__ */ new Set([...oldByKey.keys(), ...newByKey.keys()]);
      for (const k of allKeys) {
        const oEntry = oldByKey.get(k);
        const nEntry = newByKey.get(k);
        const sp = nEntry?.spec ?? oEntry?.spec;
        const oldQty = oEntry?.qty ?? 0;
        const newQty = nEntry?.qty ?? 0;
        const retained = Math.min(oldQty, newQty);
        const toCraft = Math.max(0, newQty - oldQty);
        const removed = Math.max(0, oldQty - newQty);
        if (toCraft > 0) {
          pushEntry(craftMap, sp.category, sp.id, toCraft, {
            nodeId: st.nodeId,
            stepName: st.stepName,
            recipeId: st.recipeId,
            machineDelta,
            count: toCraft,
            note: upgraded && machineDelta === 0 ? "\u5347\u7EA7\u8865\u9020" : void 0
          });
        }
        if (removed > 0) {
          pushEntry(removedMap, sp.category, sp.id, removed, {
            nodeId: st.nodeId,
            stepName: st.stepName,
            recipeId: st.recipeId,
            machineDelta: 0,
            count: removed,
            note: "\u5347\u7EA7\u6362\u4E0B"
          });
        }
        if (retained > 0 && upgraded) {
          pushEntry(reuseMap, sp.category, sp.id, retained, {
            nodeId: st.nodeId,
            stepName: st.stepName,
            recipeId: st.recipeId,
            machineDelta: 0,
            count: retained,
            note: "\u539F\u673A\u4FDD\u7559\u590D\u7528"
          });
        }
      }
    }
    let potentialCrossReuseCount = 0;
    const removedByItemId = /* @__PURE__ */ new Map();
    for (const rItem of removedMap.values()) {
      const arr = removedByItemId.get(rItem.id) ?? [];
      arr.push(rItem);
      removedByItemId.set(rItem.id, arr);
    }
    for (const [cKey, cItem] of [...craftMap.entries()]) {
      const matchingRemoved = removedByItemId.get(cItem.id);
      if (!matchingRemoved?.length) continue;
      const availRemoved = matchingRemoved.reduce((acc, x) => acc + x.count, 0);
      const overlap = Math.min(cItem.count, availRemoved);
      if (overlap <= 0) continue;
      potentialCrossReuseCount += overlap;
      if (confirmReuseRemoved) {
        cItem.count -= overlap;
        cItem.sources.push({
          nodeId: "",
          stepName: "\u6362\u4E0B\u90E8\u4EF6\u62B5\u6263",
          recipeId: "",
          machineDelta: 0,
          count: -overlap,
          note: "\u5DF2\u786E\u8BA4\u8DE8\u5DE5\u5E8F\u590D\u7528\u62B5\u6263"
        });
        if (cItem.count <= 0) craftMap.delete(cKey);
        let remToDeduct = overlap;
        for (const rEntry of matchingRemoved) {
          const take = Math.min(rEntry.count, remToDeduct);
          rEntry.count -= take;
          remToDeduct -= take;
        }
        pushEntry(reuseMap, cItem.category, cItem.id, overlap, {
          nodeId: "",
          stepName: "\u8DE8\u5DE5\u5E8F\u6362\u4E0B\u590D\u7528",
          recipeId: "",
          machineDelta: 0,
          count: overlap,
          note: "\u5DF2\u786E\u8BA4\u590D\u7528\u62B5\u6263"
        });
      }
    }
    for (const [rk, rv] of [...removedMap.entries()]) {
      if (rv.count <= 0) removedMap.delete(rk);
    }
    const finalizeList = (map) => {
      const list = [...map.values()].filter((x) => x.count > 0);
      for (const item of list) {
        item.traceText = item.sources.map(
          (s) => s.count < 0 ? `${s.stepName} (${s.count})` : `${s.stepName} +${s.count}${s.note ? ` [${s.note}]` : ""}`
        ).join("\u3001");
      }
      list.sort(
        (a, b) => (CAT_ORDER[a.category] ?? 9) - (CAT_ORDER[b.category] ?? 9) || b.count - a.count || (a.id < b.id ? -1 : 1)
      );
      return list;
    };
    const partsToCraft = finalizeList(craftMap);
    const partsReusable = finalizeList(reuseMap);
    const partsRemoved = finalizeList(removedMap);
    const fullItems = finalizeList(fullMap);
    const missingSteps = Object.values(missingWarnings);
    if (missingSteps.length > 0) {
      uncoveredNotes.push(
        `\u6709 ${missingSteps.length} \u9053\u591A\u65B9\u5757\u5DE5\u5E8F\u5C1A\u672A\u5B8C\u6574\u914D\u7F6E\u4ED3\u5BA4\uFF08\u53EF\u5728\u6E05\u5355\u9875\u70B9\u51FB\u300C\u4E00\u952E\u8865\u5168\u9ED8\u8BA4\u4ED3\u5BA4\u4E0E\u7EBF\u5708\u300D\u81EA\u52A8\u8865\u9F50\uFF09\u3002`
      );
    }
    const countDistinctItemIds = (items) => new Set(items.map((x) => x.id)).size;
    const countTotalPieces = (items) => items.reduce((a, x) => a + x.count, 0);
    return {
      incremental: {
        partsToCraft,
        partsReusable,
        partsRemoved,
        potentialCrossReuseCount,
        confirmReuseRemoved,
        orderItemTypes: countDistinctItemIds(partsToCraft),
        orderTotalPieces: countTotalPieces(partsToCraft),
        uncoveredNotes
      },
      full: {
        items: fullItems,
        orderItemTypes: countDistinctItemIds(fullItems),
        orderTotalPieces: countTotalPieces(fullItems),
        uncoveredNotes
      },
      missingWarnings
    };
  }
  function collectEffectiveOutputTargets(plan, overrideOutputTargets) {
    const out = /* @__PURE__ */ new Map();
    const add = (k, v) => {
      if (v > 0) out.set(k, (out.get(k) ?? 0) + v);
    };
    const srcTargets = overrideOutputTargets ?? (plan.targets ?? []).filter((t) => t.mode === "output");
    for (const t of srcTargets) {
      if (t.mode === "output") add(t.key, t.ratePerSec);
    }
    for (const n of plan.nodes) {
      if (n.data.nodeType === "utility" && n.data.utilityKind === "target" && n.data.resourceKind !== "power") {
        add(resourceKey(n.data.resourceKind, n.data.resourceId), n.data.ratePerSec);
      }
    }
    return out;
  }
  function mergeTargetsWithOutputOverrides(planTargets, overrideOutputs) {
    if (!overrideOutputs) return planTargets;
    const inputs = (planTargets ?? []).filter((t) => t.mode === "input");
    return [...inputs, ...overrideOutputs.filter((t) => t.mode === "output" && t.ratePerSec > 0)];
  }
  function evaluateTargetsUnderBuiltCaps(planWithBuilt, outputTargetsMap, ctx) {
    const capSolve = solveProductionPlan({ ...planWithBuilt, solveMode: "capacity" }, ctx);
    const verified = capSolve.status !== "infeasible" && capSolve.status !== "unbounded" && capSolve.status !== "empty";
    const maxByTarget = /* @__PURE__ */ new Map();
    const deficitByTarget = /* @__PURE__ */ new Map();
    const metByTarget = /* @__PURE__ */ new Map();
    if (outputTargetsMap.size === 0) {
      for (const po of capSolve.capacity?.primaryOutputs ?? []) {
        maxByTarget.set(po.key, po.ratePerSec);
        deficitByTarget.set(po.key, 0);
        metByTarget.set(po.key, verified);
      }
      return {
        capSolve,
        cappedBalanceSolve: null,
        maxByTarget,
        deficitByTarget,
        metByTarget,
        allMet: verified && (capSolve.capacity?.primaryOutputs.length ?? 0) > 0,
        verified
      };
    }
    let cappedBalanceSolve = null;
    const capScale = capSolve.capacity?.maxScale ?? 0;
    if (outputTargetsMap.size === 1 || !verified || capScale >= 1 - 1e-6) {
      for (const [k, tRate] of outputTargetsMap) {
        const po = capSolve.capacity?.primaryOutputs.find((x) => x.key === k);
        const resRow = capSolve.resources.find((x) => x.key === k);
        const net = verified ? Math.max(0, po?.ratePerSec ?? resRow?.netPerSec ?? 0) : 0;
        const def = Math.max(0, tRate - net);
        const tol = Math.max(1e-8, tRate * 1e-6);
        maxByTarget.set(k, net);
        deficitByTarget.set(k, def <= tol ? 0 : def);
        metByTarget.set(k, verified && def <= tol);
      }
    } else {
      cappedBalanceSolve = solveProductionPlan(
        { ...planWithBuilt, solveMode: "balance" },
        ctx,
        { respectBuiltCaps: true }
      );
      const balOk = cappedBalanceSolve.status !== "infeasible" && cappedBalanceSolve.status !== "unbounded" && cappedBalanceSolve.status !== "empty";
      for (const [k, tRate] of outputTargetsMap) {
        const balRow = balOk ? cappedBalanceSolve.resources.find((x) => x.key === k) : void 0;
        const po = capSolve.capacity?.primaryOutputs.find((x) => x.key === k);
        let achieved = Math.max(0, balRow?.netPerSec ?? po?.ratePerSec ?? 0);
        if (outputTargetsMap.size <= 8) {
          const { kind, id } = parseResourceKey(k);
          const singleInputs = (planWithBuilt.targets ?? []).filter((t) => t.mode === "input");
          const singleCap = solveProductionPlan(
            {
              ...planWithBuilt,
              solveMode: "capacity",
              nodes: planWithBuilt.nodes.filter(
                (n) => !(n.data.nodeType === "utility" && n.data.utilityKind === "target")
              ),
              targets: [...singleInputs, { key: k, resourceKind: kind, resourceId: id, ratePerSec: tRate, mode: "output" }]
            },
            ctx
          );
          if (singleCap.status === "optimal" || singleCap.status === "feasible") {
            const singleMax = singleCap.capacity?.primaryOutputs[0]?.ratePerSec ?? 0;
            if (achieved >= tRate - Math.max(1e-8, tRate * 1e-6)) {
              achieved = Math.max(achieved, singleMax);
            }
          }
        }
        const def = Math.max(0, balRow ? tRate - Math.max(0, balRow.netPerSec) : tRate - achieved);
        const tol = Math.max(1e-8, tRate * 1e-6);
        maxByTarget.set(k, achieved);
        deficitByTarget.set(k, def <= tol ? 0 : def);
        metByTarget.set(k, balOk && def <= tol);
      }
    }
    const allMet = verified && [...metByTarget.values()].every(Boolean);
    return {
      capSolve,
      cappedBalanceSolve,
      maxByTarget,
      deficitByTarget,
      metByTarget,
      allMet,
      verified
    };
  }
  function buildUpgradedVoltageConfigs(cfg, machine, recipe, dataset, maxTier) {
    const m = machineRules(machine);
    const results = [];
    if (fixedTier(m)) return results;
    const curPhys = computeMachinePhysics(recipe, m, cfg);
    if (!curPhys.valid) return results;
    const hc = getHatchCatalog(dataset.catalog);
    const allowed = hatchRules(m, recipe);
    const curTier = cfg.voltageTier;
    if (curTier <= maxTier) {
      const curCount = Math.max(1, Math.min(2, cfg.hatchCount ?? cfg.energyHatchCount ?? 1));
      const ampCandidates = m.multi ? [16, 64, ...laser(m) ? [256, 1024, 4096] : []] : [];
      for (const perHatchAmps of ampCandidates) {
        const isLaser = perHatchAmps >= 256;
        const qty = isLaser ? Math.min(curCount, allowed.laserMax) : curCount;
        const totalAmps = perHatchAmps * qty;
        if (totalAmps <= cfg.amps) continue;
        const hatchOpt = (isLaser ? hc.laser : hc.energy).find((h) => h.tier === curTier && h.amps === perHatchAmps && allowed.allows(h, qty));
        if (!hatchOpt) continue;
        const patch = isLaser ? {
          voltageTier: curTier,
          amps: totalAmps,
          hatchCount: qty,
          laserHatchId: hatchOpt.id,
          laserHatchCount: qty,
          laserHatches: null,
          laserLinked: { id: hatchOpt.id, count: qty },
          laserLinkedHatches: null,
          energyHatchId: m.id === "gtceu:qft" ? cfg.energyHatchId : null,
          energyHatchCount: m.id === "gtceu:qft" ? cfg.energyHatchCount ?? 1 : 0,
          energyHatches: m.id === "gtceu:qft" ? cfg.energyHatches : null,
          energyLinked: m.id === "gtceu:qft" ? cfg.energyLinked : null,
          energyLinkedHatches: m.id === "gtceu:qft" ? cfg.energyLinkedHatches : null
        } : {
          voltageTier: curTier,
          amps: totalAmps,
          hatchCount: qty,
          energyHatchId: hatchOpt.id,
          energyHatchCount: qty,
          energyHatches: null,
          energyLinked: { id: hatchOpt.id, count: qty },
          energyLinkedHatches: null,
          laserHatchId: null,
          laserHatchCount: 0,
          laserHatches: null,
          laserLinked: null,
          laserLinkedHatches: null
        };
        const testPhys = computeMachinePhysics(recipe, m, { ...cfg, ...patch });
        if (testPhys.valid && testPhys.craftsPerSec > curPhys.craftsPerSec * (1 + EPS2)) {
          results.push({
            label: `\u6269\u5BB9\u4F9B\u7535\u81F3 ${getTierName(curTier)} ${formatAmpsBadge(totalAmps)}\uFF08${qty}\xD7${hatchOpt.name}\uFF09`,
            condition: `\u4FDD\u6301 ${getTierName(curTier)} \u7535\u538B\u7B49\u7EA7\uFF0C\u5C06\u4F9B\u7535\u4ED3\u66F4\u6362\u4E3A ${qty}\xD7${hatchOpt.name} \u5E76\u63A5\u5165\u8DB3\u989D\u7535\u6D41`,
            patch
          });
          break;
        }
      }
    }
    let prevSpeed = curPhys.craftsPerSec;
    for (let nextTier = curTier + 1; nextTier <= Math.min(maxTier, curTier + 2); nextTier++) {
      const curCount = Math.max(1, Math.min(2, cfg.hatchCount ?? cfg.energyHatchCount ?? 1));
      const baseNext = {
        ...cfg,
        voltageTier: nextTier,
        energyLinked: null,
        energyLinkedHatches: null,
        laserLinked: null,
        laserLinkedHatches: null
      };
      const suggested = suggestDefaultHatches(dataset.catalog, m, baseNext, void 0, recipe);
      if (!suggested.laserHatchId && !suggested.energyHatchId) continue;
      const patch = {
        voltageTier: nextTier,
        amps: cfg.amps,
        hatchCount: curCount,
        ...suggested,
        // Preserve maintenance & coil count from existing config
        maintenanceHatchId: cfg.maintenanceHatchId,
        maintenanceHatchCount: cfg.maintenanceHatchCount,
        maintenanceDurationMultiplier: cfg.maintenanceDurationMultiplier,
        coilCount: cfg.coilCount,
        energyLinkedHatches: null,
        laserLinkedHatches: null
      };
      if (patch.energyHatchId && (patch.energyHatchCount ?? 0) > 0) {
        patch.energyLinked = { id: patch.energyHatchId, count: patch.energyHatchCount };
        patch.laserLinked = null;
      } else if (patch.laserHatchId && (patch.laserHatchCount ?? 0) > 0) {
        patch.laserLinked = { id: patch.laserHatchId, count: patch.laserHatchCount };
        patch.energyLinked = null;
      }
      const sup = linkedPower({ ...cfg, ...patch });
      if (sup) {
        patch.voltageTier = sup.tier;
        patch.amps = sup.amps;
        patch.hatchCount = sup.count;
      }
      const testPhys = computeMachinePhysics(recipe, m, { ...cfg, ...patch });
      if (testPhys.valid && testPhys.craftsPerSec > prevSpeed * (1 + EPS2)) {
        const hatchDesc = patch.laserHatchId && (patch.laserHatchCount ?? 0) > 0 ? `${patch.laserHatchCount}\xD7${dataset.getResourceName("item", patch.laserHatchId)}` : patch.energyHatchId && (patch.energyHatchCount ?? 0) > 0 ? `${patch.energyHatchCount}\xD7${dataset.getResourceName("item", patch.energyHatchId)}` : `${getTierName(nextTier)} \u4F9B\u7535`;
        results.push({
          label: `\u5347\u538B\u81F3 ${getTierName(nextTier)} ${formatAmpsBadge(patch.amps ?? cfg.amps)}`,
          condition: `\u9700\u63D0\u4F9B ${getTierName(nextTier)} \u7535\u7F51\u4F9B\u7535\u5E76\u66F4\u6362\u5DF2\u5EFA\u8BBE\u5907\u7684\u4F9B\u7535\u4ED3\u4E3A ${hatchDesc}`,
          patch
        });
        prevSpeed = testPhys.craftsPerSec;
      }
    }
    return results;
  }
  function hasExpansionData(plan) {
    const pendingBuild = !!plan.expansionMeta?.pendingBuild;
    const planHasBuilt = plan.nodes.some(
      (n) => n.data.nodeType === "machine" && (n.data.builtCount != null || n.data.installedBaseline != null || n.data.plannedCount != null)
    );
    return pendingBuild || planHasBuilt;
  }
  function createExpansionReader() {
    let previous;
    return (plan, dataset, draft, prefs) => {
      if (draft?.planId !== plan.id) draft = null;
      if (!draft && !hasExpansionData(plan)) {
        previous = void 0;
        return null;
      }
      const focus = draft ? draft.focusNodeId : prefs.focusNodeId;
      const key2 = JSON.stringify([plan, draft && { ...draft, operatingView: void 0, candidateFilter: void 0 }, focus]);
      if (!previous || previous.dataset !== dataset || previous.key !== key2) {
        const render = prepareExpansion(plan, dataset, draft, focus);
        previous = render && dataset ? { dataset, key: key2, render } : void 0;
      }
      const ui = draft ?? prefs;
      return previous?.render(ui.operatingView ?? "target", ui.candidateFilter ?? "balanced") ?? null;
    };
  }
  function computeExpansionAnalysis(plan, dataset, draft = null, uiPrefs) {
    const ui = draft && draft.planId === plan?.id ? draft : uiPrefs;
    const render = prepareExpansion(plan, dataset, draft, ui?.focusNodeId);
    return render?.(ui?.operatingView ?? "target", ui?.candidateFilter ?? "balanced") ?? null;
  }
  function prepareExpansion(plan, dataset, draft, focus) {
    if (!plan || !dataset) return null;
    const isPreview = !!draft && draft.planId === plan.id;
    if (!isPreview && !hasExpansionData(plan)) return null;
    const pendingBuild = !!plan.expansionMeta?.pendingBuild;
    const ctx = {
      recipesById: dataset.recipesById,
      machinesById: dataset.machinesById,
      getResourceName: (kind, id) => dataset.getResourceName(kind, id)
    };
    const confirmReuseRemoved = (isPreview ? draft?.confirmReuseRemoved : plan.expansionMeta?.confirmReuseRemoved) ?? false;
    const effectiveTargets = isPreview ? mergeTargetsWithOutputOverrides(plan.targets ?? [], draft.targets) : plan.targets ?? [];
    const outputTargetsMap = collectEffectiveOutputTargets(plan, isPreview ? draft.targets : void 0);
    const machineNodes = plan.nodes.filter(
      (n) => n.data.nodeType === "machine"
    );
    const unknownBuiltNodeIds = [];
    const installedNodes = plan.nodes.map((n) => {
      if (n.data.nodeType !== "machine") return n;
      const rawBuilt = isPreview && Object.prototype.hasOwnProperty.call(draft.builtOverrides, n.id) ? draft.builtOverrides[n.id] : n.data.builtCount ?? null;
      if (rawBuilt == null) unknownBuiltNodeIds.push(n.id);
      const baseCfg = n.data.installedBaseline ? applyBaselineToConfig(n.data, n.data.installedBaseline) : n.data;
      return {
        ...n,
        data: {
          ...baseCfg,
          builtCount: rawBuilt,
          installedBaseline: null,
          plannedCount: null
        }
      };
    });
    const installedById = new Map(installedNodes.map((n) => [n.id, n]));
    const machineCounts = /* @__PURE__ */ new Map();
    for (const n of machineNodes) {
      const id = n.data.machineId;
      machineCounts.set(id, (machineCounts.get(id) ?? 0) + 1);
    }
    const installedPlanForTargetBalance = {
      ...plan,
      solveMode: "balance",
      targets: effectiveTargets,
      nodes: installedNodes
    };
    const baselineBalanceSolve = solveProductionPlan(installedPlanForTargetBalance, ctx);
    const currentEval = evaluateTargetsUnderBuiltCaps(
      { ...installedPlanForTargetBalance, solveMode: "capacity" },
      outputTargetsMap,
      ctx
    );
    const currentCapSolve = currentEval.capSolve;
    const stepLabelOf = (nodeId, cfg, idx) => {
      const baseName = cfg.customLabel || dataset.machinesById.get(cfg.machineId)?.n || cfg.machineId;
      const sameMachineCount = machineCounts.get(cfg.machineId) ?? 0;
      if (!cfg.customLabel && sameMachineCount > 1) {
        const rShort = cfg.recipeId.includes("/") ? cfg.recipeId.slice(cfg.recipeId.lastIndexOf("/") + 1) : cfg.recipeId;
        return `${baseName} (#${idx + 1} ${rShort})`;
      }
      return baseName;
    };
    const stepNamesById = /* @__PURE__ */ new Map();
    machineNodes.forEach((n, idx) => {
      const instNode = installedById.get(n.id);
      const cfg = instNode?.data ?? n.data;
      stepNamesById.set(n.id, stepLabelOf(n.id, cfg, idx));
    });
    const externalShortfalls = [];
    const hasCappedInputs = effectiveTargets.some((t) => t.mode === "input") || plan.nodes.some((n) => n.data.nodeType === "utility" && n.data.utilityKind === "source");
    if (hasCappedInputs && outputTargetsMap.size > 0) {
      const uncappedTargets = effectiveTargets.filter((t) => t.mode !== "input");
      const uncappedNodes = installedPlanForTargetBalance.nodes.map(
        (n) => n.data.nodeType === "utility" && n.data.utilityKind === "source" ? { ...n, data: { ...n.data, ratePerSec: 1e15 } } : n
      );
      const refBal = solveProductionPlan(
        { ...installedPlanForTargetBalance, targets: uncappedTargets, nodes: uncappedNodes, solveMode: "balance" },
        ctx
      );
      const capByKey = /* @__PURE__ */ new Map();
      for (const t of effectiveTargets) {
        if (t.mode === "input") capByKey.set(t.key, (capByKey.get(t.key) ?? 0) + t.ratePerSec);
      }
      for (const n of plan.nodes) {
        if (n.data.nodeType === "utility" && n.data.utilityKind === "source" && n.data.resourceKind !== "power") {
          const k = resourceKey(n.data.resourceKind, n.data.resourceId);
          capByKey.set(k, (capByKey.get(k) ?? 0) + n.data.ratePerSec);
        }
      }
      for (const [k, capVal] of capByKey) {
        const rRow = refBal.resources.find((r) => r.key === k);
        const reqImport = rRow?.imported ?? Math.max(0, -(rRow?.netPerSec ?? 0));
        const tol = Math.max(1e-7, capVal * 1e-6);
        if (reqImport > capVal + tol) {
          const { kind, id } = parseResourceKey(k);
          externalShortfalls.push({
            key: k,
            resourceKind: kind,
            resourceId: id,
            name: dataset.getResourceName(kind, id),
            currentCap: capVal,
            requiredRate: reqImport,
            shortfall: reqImport - capVal
          });
        }
      }
    }
    const lockConflicts = [];
    const pinnedMachineNodes = installedNodes.filter(
      (n) => n.data.nodeType === "machine" && n.data.pinnedCount != null
    );
    for (const pn of pinnedMachineNodes) {
      const pin = pn.data.pinnedCount;
      const built = pn.data.builtCount;
      const sName = stepNamesById.get(pn.id) ?? pn.id;
      if (built != null && built < pin - EPS2) {
        lockConflicts.push({
          nodeId: pn.id,
          stepName: sName,
          pinnedCount: pin,
          builtCount: built,
          reason: `\u5DF2\u9501\u5B9A\u6EE1\u8F7D \xD7${formatNumber(pin)} \u53F0\uFF0C\u4F46\u5F53\u524D\u5DF2\u5EFA\u4EC5 ${formatNumber(built)} \u53F0\uFF08\u7B49\u5F0F\u7EA6\u675F\u4E0E\u5F53\u524D\u5DF2\u5EFA\u4E0A\u9650\u51B2\u7A81\uFF0C\u9700\u8865\u5EFA\u6216\u7531\u73A9\u5BB6\u89E3\u9501\uFF09`
        });
      }
    }
    if (pinnedMachineNodes.length > 0) {
      const balHasDeficit = baselineBalanceSolve.resources.some(
        (r) => r.targetRate != null && (r.deficit ?? 0) > Math.max(1e-8, r.targetRate * 1e-6)
      );
      if (baselineBalanceSolve.status === "infeasible" || balHasDeficit) {
        for (const pn of pinnedMachineNodes) {
          if (lockConflicts.some((c) => c.nodeId === pn.id)) continue;
          const unpinnedNodes = installedPlanForTargetBalance.nodes.map(
            (n) => n.id === pn.id && n.data.nodeType === "machine" ? { ...n, data: { ...n.data, pinnedCount: null } } : n
          );
          const testSolve = solveProductionPlan(
            { ...installedPlanForTargetBalance, nodes: unpinnedNodes, solveMode: "balance" },
            ctx
          );
          const prevTotalDef = baselineBalanceSolve.resources.reduce((a, r) => a + (r.deficit ?? 0), 0);
          const nextTotalDef = testSolve.resources.reduce((a, r) => a + (r.deficit ?? 0), 0);
          if (baselineBalanceSolve.status === "infeasible" && testSolve.status !== "infeasible" || balHasDeficit && nextTotalDef < prevTotalDef - 1e-5) {
            lockConflicts.push({
              nodeId: pn.id,
              stepName: stepNamesById.get(pn.id) ?? pn.id,
              pinnedCount: pn.data.pinnedCount,
              builtCount: pn.data.builtCount ?? null,
              reason: baselineBalanceSolve.status === "infeasible" ? `\u5DE5\u5E8F\u9501\u5B9A\u6EE1\u8F7D \xD7${formatNumber(pn.data.pinnedCount)} \u53F0\u4E0E\u5176\u4ED6\u9501\u5B9A/\u81EA\u4EA7\u7269\u6599\u5B88\u6052\u51B2\u7A81\uFF0C\u8BF7\u5B9A\u4F4D\u5361\u7247\u5E76\u51B3\u5B9A\u662F\u5426\u89E3\u9501` : `\u5DE5\u5E8F\u9501\u5B9A\u6EE1\u8F7D \xD7${formatNumber(pn.data.pinnedCount)} \u53F0\u9650\u5236\u4E86\u6574\u7EBF\u4EA7\u91CF\u4E0A\u9650\uFF0C\u5BFC\u81F4\u65B0\u76EE\u6807\u65E0\u6CD5\u8FBE\u6210\uFF0C\u662F\u5426\u89E3\u9501\u7531\u73A9\u5BB6\u51B3\u5B9A`
            });
          }
        }
        if (baselineBalanceSolve.status === "infeasible" && lockConflicts.length === 0) {
          const allUnpinned = installedPlanForTargetBalance.nodes.map(
            (n) => n.data.nodeType === "machine" ? { ...n, data: { ...n.data, pinnedCount: null } } : n
          );
          const testAll = solveProductionPlan(
            { ...installedPlanForTargetBalance, nodes: allUnpinned, solveMode: "balance" },
            ctx
          );
          if (testAll.status !== "infeasible") {
            for (const pn of pinnedMachineNodes) {
              lockConflicts.push({
                nodeId: pn.id,
                stepName: stepNamesById.get(pn.id) ?? pn.id,
                pinnedCount: pn.data.pinnedCount,
                builtCount: pn.data.builtCount ?? null,
                reason: `\u591A\u5F20\u9501\u5B9A\u5361\u7247\uFF08\u542B\u672C\u5DE5\u5E8F \xD7${formatNumber(pn.data.pinnedCount)} \u53F0\uFF09\u7684\u6EE1\u8F7D\u901F\u7387\u4E92\u4E0D\u517C\u5BB9\uFF0C\u8BF7\u7531\u73A9\u5BB6\u51B3\u5B9A\u89E3\u9501\u54EA\u5F20\u5361\u7247`
              });
            }
          }
        }
      }
    }
    const primaryTargetKey = [...outputTargetsMap.keys()][0] ?? currentCapSolve.capacity?.primaryOutputs[0]?.key ?? "";
    const getPrimaryMax = (ev) => primaryTargetKey ? ev.maxByTarget.get(primaryTargetKey) ?? 0 : 0;
    const getTotalDeficit = (ev) => [...ev.deficitByTarget.values()].reduce((a, b) => a + b, 0);
    const curPrimaryMax = getPrimaryMax(currentEval);
    const curTotalDef = getTotalDeficit(currentEval);
    const summarize = (ev) => ({
      maxByTarget: ev.maxByTarget,
      deficitByTarget: ev.deficitByTarget,
      allMet: ev.allMet,
      verified: ev.verified,
      bottlenecks: ev.capSolve.capacity?.bottlenecks ?? []
    });
    const firstTrials = /* @__PURE__ */ new Map();
    const trialRanking = [];
    const comboTrials = [];
    const runTrialIncrement = (incNodeIds, isCombo) => {
      const incSet = new Set(incNodeIds);
      const trialNodes = installedNodes.map((n) => {
        if (n.data.nodeType !== "machine" || !incSet.has(n.id)) return n;
        if (n.data.builtCount == null || n.data.pinnedCount != null) return null;
        return { ...n, data: { ...n.data, builtCount: n.data.builtCount + 1 } };
      });
      if (trialNodes.some((x) => x === null)) return null;
      const ev = evaluateTargetsUnderBuiltCaps(
        { ...installedPlanForTargetBalance, nodes: trialNodes, solveMode: "capacity" },
        outputTargetsMap,
        ctx
      );
      firstTrials.set(JSON.stringify(incNodeIds), summarize(ev));
      if (!ev.verified) return null;
      const afterMax = getPrimaryMax(ev);
      const afterDef = getTotalDeficit(ev);
      const gain = afterMax - curPrimaryMax;
      const defRed = Math.max(0, curTotalDef - afterDef);
      const names = incNodeIds.map((id) => stepNamesById.get(id) ?? id);
      return {
        nodeIds: incNodeIds,
        stepNames: names,
        addedMachines: incNodeIds.length,
        isCombo,
        label: isCombo ? `\u7EC4\u5408\u6269\u5EFA\uFF1A${names.map((x) => `${x}+1`).join("\u3001")}` : `${names[0]} +1 \u53F0`,
        beforeMaxRate: curPrimaryMax,
        afterMaxRate: afterMax,
        gainPerSec: Math.abs(gain) <= 1e-7 ? 0 : gain,
        deficitReduction: defRed <= 1e-7 ? 0 : defRed,
        remainingDeficit: primaryTargetKey ? ev.deficitByTarget.get(primaryTargetKey) ?? afterDef : afterDef,
        meetsAllTargets: ev.allMet,
        nextBottlenecks: ev.capSolve.capacity?.bottlenecks ?? []
      };
    };
    if (currentEval.verified) {
      const curBnIds = new Set(
        (currentCapSolve.capacity?.bottlenecks ?? []).filter((b) => b.kind === "machine").map((b) => b.id)
      );
      for (const n of installedNodes) {
        if (n.data.nodeType !== "machine") continue;
        if (n.data.builtCount == null || n.data.pinnedCount != null) continue;
        const sn = baselineBalanceSolve.nodes[n.id];
        if (sn && !sn.physics.valid) continue;
        const tr = runTrialIncrement([n.id], false);
        if (tr) trialRanking.push(tr);
      }
      trialRanking.sort((a, b) => {
        if (Math.abs(b.deficitReduction - a.deficitReduction) > 1e-6) {
          return b.deficitReduction - a.deficitReduction;
        }
        if (Math.abs(b.gainPerSec - a.gainPerSec) > 1e-6) {
          return b.gainPerSec - a.gainPerSec;
        }
        const aBn = curBnIds.has(a.nodeIds[0]) ? 1 : 0;
        const bBn = curBnIds.has(b.nodeIds[0]) ? 1 : 0;
        if (bBn !== aBn) return bBn - aBn;
        return 0;
      });
      const bestSingleGain = trialRanking[0] ? Math.max(trialRanking[0].gainPerSec, trialRanking[0].deficitReduction) : 0;
      if (!currentEval.allMet && bestSingleGain <= 1e-6) {
        const candidateBnIds = installedNodes.filter(
          (n) => n.data.nodeType === "machine" && n.data.builtCount != null && n.data.pinnedCount == null && (curBnIds.has(n.id) || (currentCapSolve.nodes[n.id]?.utilization ?? 0) >= 0.9999)
        ).map((n) => n.id);
        for (let i = 0; i < Math.min(candidateBnIds.length, 8); i++) {
          for (let j = i + 1; j < Math.min(candidateBnIds.length, 8); j++) {
            const combo = runTrialIncrement([candidateBnIds[i], candidateBnIds[j]], true);
            if (combo && (combo.gainPerSec > 1e-6 || combo.deficitReduction > 1e-6)) {
              comboTrials.push(combo);
            }
          }
        }
        if (comboTrials.length === 0 && candidateBnIds.length > 2) {
          const allCombo = runTrialIncrement(candidateBnIds, true);
          if (allCombo && (allCombo.gainPerSec > 1e-6 || allCombo.deficitReduction > 1e-6)) {
            comboTrials.push(allCombo);
          }
        }
        comboTrials.sort(
          (a, b) => b.deficitReduction / b.addedMachines - a.deficitReduction / a.addedMachines || b.gainPerSec - a.gainPerSec
        );
      }
    }
    const hasActiveInputBottleneck = (currentCapSolve.capacity?.bottlenecks ?? []).some(
      (b) => b.kind === "input"
    );
    const anyPositiveMachineTrial = trialRanking.some((t) => t.gainPerSec > 1e-6 || t.deficitReduction > 1e-6) || comboTrials.length > 0;
    const blockedByExternalSupply = !currentEval.allMet && !anyPositiveMachineTrial && (hasActiveInputBottleneck || externalShortfalls.length > 0);
    const recommendedSequence = [];
    if (currentEval.verified && !currentEval.allMet && !blockedByExternalSupply) {
      const workCounts = /* @__PURE__ */ new Map();
      for (const n of installedNodes) {
        if (n.data.nodeType === "machine" && n.data.builtCount != null) {
          workCounts.set(n.id, n.data.builtCount);
        }
      }
      let workEval = summarize(currentEval);
      for (let stepNum = 1; stepNum <= 24 && !workEval.allMet; stepNum++) {
        const workMax = getPrimaryMax(workEval);
        const workDef = getTotalDeficit(workEval);
        let bestIds = null;
        let bestEv = null;
        let bestScore = 0;
        let bestIsCombo = false;
        const tryIncrement = (ids2) => {
          const cached = stepNum === 1 ? firstTrials.get(JSON.stringify(ids2)) : void 0;
          if (cached) return cached;
          const added = new Set(ids2);
          const nodes = installedNodes.map((n) => {
            const built = workCounts.get(n.id);
            if (n.data.nodeType !== "machine" || built == null) return n;
            const builtCount = built + (added.has(n.id) ? 1 : 0);
            return builtCount === n.data.builtCount ? n : { ...n, data: { ...n.data, builtCount } };
          });
          return summarize(evaluateTargetsUnderBuiltCaps(
            { ...installedPlanForTargetBalance, nodes, solveMode: "capacity" },
            outputTargetsMap,
            ctx
          ));
        };
        for (const n of installedNodes) {
          if (n.data.nodeType !== "machine" || n.data.pinnedCount != null) continue;
          const curC = workCounts.get(n.id);
          if (curC == null) continue;
          const ev = tryIncrement([n.id]);
          if (!ev.verified) continue;
          const defRed = Math.max(0, workDef - getTotalDeficit(ev));
          const gain = Math.max(0, getPrimaryMax(ev) - workMax);
          const needMore = curC < (baselineBalanceSolve.nodes[n.id]?.ceilMachineCount ?? 0) ? 1e-4 : 0;
          const score = (outputTargetsMap.size > 1 ? defRed : gain) + needMore;
          if ((defRed > 1e-6 || gain > 1e-6) && score > bestScore) {
            bestScore = score;
            bestIds = [n.id];
            bestEv = ev;
            bestIsCombo = false;
          }
        }
        if (!bestIds) {
          const wBns = workEval.bottlenecks.filter((b) => b.kind === "machine").map((b) => b.id).filter((id) => {
            const nd = installedById.get(id);
            return nd?.data.nodeType === "machine" && nd.data.pinnedCount == null;
          });
          const combosToTry = [];
          for (let i = 0; i < Math.min(wBns.length, 6); i++) {
            for (let j = i + 1; j < Math.min(wBns.length, 6); j++) {
              combosToTry.push([wBns[i], wBns[j]]);
            }
          }
          if (wBns.length > 2) combosToTry.push(wBns);
          for (const cIds of combosToTry) {
            const ev = tryIncrement(cIds);
            if (!ev.verified) continue;
            const defRed = Math.max(0, workDef - getTotalDeficit(ev));
            const gain = Math.max(0, getPrimaryMax(ev) - workMax);
            const score = (outputTargetsMap.size > 1 ? defRed : gain) / cIds.length;
            if ((defRed > 1e-6 || gain > 1e-6) && score > bestScore) {
              bestScore = score;
              bestIds = cIds;
              bestEv = ev;
              bestIsCombo = true;
            }
          }
        }
        if (!bestIds || !bestEv) break;
        const fromCounts = bestIds.map((id) => workCounts.get(id) ?? 0);
        const toCounts = fromCounts.map((c) => c + 1);
        bestIds.forEach((id, idx) => workCounts.set(id, toCounts[idx]));
        const afterMax = getPrimaryMax(bestEv);
        const remDef = primaryTargetKey ? bestEv.deficitByTarget.get(primaryTargetKey) ?? getTotalDeficit(bestEv) : getTotalDeficit(bestEv);
        recommendedSequence.push({
          stepNumber: stepNum,
          nodeIds: bestIds,
          stepNames: bestIds.map((id) => stepNamesById.get(id) ?? id),
          fromCounts,
          toCounts,
          addedMachines: bestIds.length,
          isCombo: bestIsCombo,
          beforeMaxRate: workMax,
          afterMaxRate: afterMax,
          gainPerSec: afterMax - workMax,
          remainingDeficit: remDef,
          meetsAllTargets: bestEv.allMet,
          nextBottlenecks: bestEv.bottlenecks,
          note: bestEv.allMet ? "\u5DF2\u8FBE\u6807\uFF0C\u540E\u7EED\u74F6\u9888\u65E0\u9700\u52A0\u5165\u672C\u6B21\u8BA2\u5355" : void 0
        });
        workEval = bestEv;
      }
    }
    const curMachineBns = (currentCapSolve.capacity?.bottlenecks ?? []).filter(
      (b) => b.kind === "machine"
    );
    let focusNodeId = focus ?? null;
    if (!focusNodeId || !machineNodes.some((n) => n.id === focusNodeId)) {
      focusNodeId = curMachineBns[0]?.id ?? trialRanking.find((t) => t.gainPerSec > 0)?.nodeIds[0] ?? machineNodes.find((n) => {
        const inst = installedById.get(n.id)?.data;
        const req = baselineBalanceSolve.nodes[n.id]?.ceilMachineCount ?? 0;
        return inst?.builtCount != null && req > inst.builtCount;
      })?.id ?? machineNodes[0]?.id ?? null;
    }
    const focusStepName = focusNodeId ? stepNamesById.get(focusNodeId) ?? focusNodeId : "";
    const curOperatingEUt = currentCapSolve.totalEUtConsumed;
    const curPeakEUt = currentCapSolve.peakEUt;
    const curInputsByKey = /* @__PURE__ */ new Map();
    for (const r of currentCapSolve.netInputs) {
      curInputsByKey.set(r.key, Math.abs(r.netPerSec));
    }
    const balances = /* @__PURE__ */ new Map();
    const balanceFor = (patches, nodes) => {
      if (!Object.keys(patches).length) return baselineBalanceSolve;
      let result = balances.get(patches);
      if (!result) {
        result = solveProductionPlan({ ...installedPlanForTargetBalance, nodes }, ctx);
        balances.set(patches, result);
      }
      return result;
    };
    const makeCandidate = (id, kind, kindLabel, nodeId, stepName, title, requiredCondition, nodeConfigPatches, explicitCounts) => {
      const candNodesForBal = installedNodes.map((n) => {
        if (n.data.nodeType !== "machine") return n;
        const p = nodeConfigPatches[n.id];
        return p ? { ...n, data: { ...n.data, ...p } } : n;
      });
      const candBal = balanceFor(nodeConfigPatches, candNodesForBal);
      const candidateById = new Map(candNodesForBal.map((n) => [n.id, n]));
      const expandedCounts = {};
      let addedMachinesCount = 0;
      const candNodesWithCaps = candNodesForBal.map((n) => {
        if (n.data.nodeType !== "machine") return n;
        const instNode = installedById.get(n.id);
        const built = instNode.data.builtCount;
        let expCount;
        if (explicitCounts && Object.prototype.hasOwnProperty.call(explicitCounts, n.id)) {
          expCount = explicitCounts[n.id];
        } else if (kind === "full_balance") {
          const req = candBal.nodes[n.id]?.ceilMachineCount ?? 0;
          expCount = built != null ? built + Math.max(0, req - built) : req;
        } else {
          expCount = built ?? (candBal.nodes[n.id]?.ceilMachineCount ?? 0);
        }
        expandedCounts[n.id] = expCount;
        if (built != null) addedMachinesCount += Math.max(0, expCount - built);
        return {
          ...n,
          data: {
            ...n.data,
            builtCount: built == null && kind !== "full_balance" ? null : expCount
          }
        };
      });
      const ev = evaluateTargetsUnderBuiltCaps(
        { ...installedPlanForTargetBalance, nodes: candNodesWithCaps, solveMode: "capacity" },
        outputTargetsMap,
        ctx
      );
      const opSolve = ev.allMet ? solveProductionPlan(
        { ...installedPlanForTargetBalance, nodes: candNodesWithCaps, solveMode: "balance" },
        ctx,
        { respectBuiltCaps: true }
      ) : ev.cappedBalanceSolve ?? ev.capSolve;
      const operatingEUt = opSolve.totalEUtConsumed;
      const peakEUt = ev.capSolve.peakEUt;
      const inputChanges = [];
      const seenInKeys = /* @__PURE__ */ new Set([
        ...curInputsByKey.keys(),
        ...opSolve.netInputs.map((r) => r.key)
      ]);
      for (const ik of seenInKeys) {
        const beforeR = curInputsByKey.get(ik) ?? 0;
        const afterRow = opSolve.netInputs.find((r) => r.key === ik);
        const afterR = afterRow ? Math.abs(afterRow.netPerSec) : 0;
        if (Math.abs(afterR - beforeR) > Math.max(1e-6, beforeR * 1e-5)) {
          const { kind: rk, id: rid } = parseResourceKey(ik);
          inputChanges.push({
            key: ik,
            name: dataset.getResourceName(rk, rid),
            resourceKind: rk,
            beforeRate: beforeR,
            afterRate: afterR,
            deltaRate: afterR - beforeR
          });
        }
      }
      const bomSteps = machineNodes.map((origN) => {
        const inst = installedById.get(origN.id).data;
        const cand = candidateById.get(origN.id).data;
        return {
          nodeId: origN.id,
          stepName: stepNamesById.get(origN.id) ?? origN.id,
          recipeId: cand.recipeId,
          oldCount: inst.builtCount ?? 0,
          newCount: expandedCounts[origN.id] ?? 0,
          oldCfg: inst,
          newCfg: cand
        };
      });
      const bomDiff = computeBomDiffAndFull(bomSteps, dataset, confirmReuseRemoved);
      const afterMax = getPrimaryMax(ev);
      const remDef = primaryTargetKey ? ev.deficitByTarget.get(primaryTargetKey) ?? getTotalDeficit(ev) : getTotalDeficit(ev);
      return {
        id,
        kind,
        kindLabel,
        nodeId,
        stepName,
        title,
        supported: true,
        requiredCondition,
        meetsAllTargets: ev.allMet,
        postVerified: ev.verified,
        beforeMaxRate: curPrimaryMax,
        afterMaxRate: afterMax,
        netGainPerSec: Math.abs(afterMax - curPrimaryMax) <= 1e-7 ? 0 : afterMax - curPrimaryMax,
        remainingDeficit: remDef,
        addedMachinesCount,
        operatingEUt,
        deltaOperatingEUt: operatingEUt - curOperatingEUt,
        peakEUt,
        deltaPeakEUt: peakEUt - curPeakEUt,
        inputChanges,
        partsToCraft: bomDiff.incremental.partsToCraft,
        partsReusable: bomDiff.incremental.partsReusable,
        partsRemoved: bomDiff.incremental.partsRemoved,
        nextBottlenecks: ev.capSolve.capacity?.bottlenecks ?? [],
        recommended: false,
        nodeConfigPatches,
        nodeExpandedCounts: expandedCounts
      };
    };
    const makeUnsupported = (id, kind, kindLabel, nodeId, stepName, title, incompatibleReason) => ({
      id,
      kind,
      kindLabel,
      nodeId,
      stepName,
      title,
      supported: false,
      incompatibleReason,
      requiredCondition: incompatibleReason,
      meetsAllTargets: false,
      postVerified: false,
      beforeMaxRate: curPrimaryMax,
      afterMaxRate: curPrimaryMax,
      netGainPerSec: 0,
      remainingDeficit: curTotalDef,
      addedMachinesCount: 0,
      operatingEUt: curOperatingEUt,
      deltaOperatingEUt: 0,
      peakEUt: curPeakEUt,
      deltaPeakEUt: 0,
      inputChanges: [],
      partsToCraft: [],
      partsReusable: [],
      partsRemoved: [],
      nextBottlenecks: [],
      recommended: false
    });
    const supportedCandidates = [];
    const unsupportedCandidates = [];
    if (!isPreview && plan.nodes.some((n) => n.data.nodeType === "machine" && (n.data.installedBaseline != null || n.data.plannedCount != null))) {
      const savedPatches = {};
      const savedCounts = {};
      const savedBalance = solveProductionPlan({ ...plan, solveMode: "balance" }, ctx);
      for (const n of plan.nodes) {
        if (n.data.nodeType !== "machine") continue;
        if (n.data.installedBaseline) {
          const { installedBaseline: _ib, builtCount: _bc, plannedCount: _pc, ...rest } = n.data;
          savedPatches[n.id] = rest;
        }
        const req = savedBalance.nodes[n.id]?.ceilMachineCount ?? 0;
        const b = n.data.builtCount ?? 0;
        savedCounts[n.id] = n.data.plannedCount != null ? Math.max(b, n.data.plannedCount) : b + Math.max(0, req - b);
      }
      supportedCandidates.push(
        makeCandidate(
          "saved_plan",
          "full_balance",
          "\u5DF2\u9009\u6269\u5EFA\u65B9\u6848",
          null,
          "\u6574\u7EBF\u6269\u5EFA",
          plan.expansionMeta?.selectedCandidateLabel || "\u5F53\u524D\u5DF2\u4FDD\u5B58\u6269\u5EFA\u65B9\u6848",
          "\u6309\u53E6\u5B58\u7684\u6269\u5EFA\u65B9\u6848\u914D\u7F6E\u4E0E\u65B0\u589E\u53F0\u6570\u6267\u884C",
          savedPatches,
          savedCounts
        )
      );
    }
    supportedCandidates.push(
      makeCandidate(
        "full_balance",
        "full_balance",
        "\u6574\u7EBF\u914D\u5E73\u52A0\u673A",
        null,
        "\u6574\u7EBF\u914D\u5E73",
        "\u6309\u76EE\u6807\u914D\u5E73\u8865\u9F50\u5168\u90E8\u7F3A\u53E3\u673A\u5668\uFF08\u4FDD\u7559\u539F\u673A\u914D\u7F6E\uFF09",
        "\u65E0\u9700\u6539\u52A8\u73B0\u6709\u8BBE\u5907\u7535\u538B/\u5E76\u884C/\u7EBF\u5708\uFF0C\u4EC5\u65B0\u5EFA\u7F3A\u53E3\u673A\u5668\u53CA\u914D\u5957\u4ED3\u5BA4",
        {}
      )
    );
    if (focusNodeId) {
      const focusInst = installedById.get(focusNodeId);
      if (focusInst && focusInst.data.nodeType === "machine") {
        const cfg = focusInst.data;
        const r = resolveInputs(dataset.recipesById.get(cfg.recipeId), cfg);
        const rawM = dataset.machinesById.get(cfg.machineId);
        const m = rawM ? machineRules(rawM) : void 0;
        const curPhys = r && m ? computeMachinePhysics(r, m, cfg) : null;
        const maxTier = plan.maxTier ?? 14;
        const built = cfg.builtCount;
        if (cfg.pinnedCount != null) {
          unsupportedCandidates.push(
            makeUnsupported(
              `add_machine:${focusNodeId}:locked`,
              "add_machine",
              "\u52A0\u673A\u5668",
              focusNodeId,
              focusStepName,
              `${focusStepName} +1 \u53F0`,
              `\u8BE5\u5DE5\u5E8F\u5DF2\u8BBE\u7F6E\u6EE1\u8F7D\u9501\u5B9A \xD7${formatNumber(cfg.pinnedCount)} \u53F0\uFF0C\u9700\u7531\u73A9\u5BB6\u5148\u89E3\u9501\u540E\u624D\u80FD\u589E\u52A0\u53F0\u6570`
            )
          );
        } else if (built == null) {
          unsupportedCandidates.push(
            makeUnsupported(
              `add_machine:${focusNodeId}:unknown`,
              "add_machine",
              "\u52A0\u673A\u5668",
              focusNodeId,
              focusStepName,
              `${focusStepName} +1 \u53F0`,
              "\u8BE5\u5DE5\u5E8F\u5C1A\u672A\u586B\u5199\u5DF2\u5EFA\u53F0\u6570\uFF08\u7A7A\u503C\u672A\u77E5\uFF09\uFF0C\u8BF7\u5148\u586B\u5165\u5DF2\u5EFA\u53F0\u6570\u540E\u518D\u8BD5\u7B97\u5355\u6B65\u52A0\u673A"
            )
          );
        } else {
          const countsPlus1 = {};
          for (const mn of installedNodes) {
            if (mn.data.nodeType === "machine" && mn.data.builtCount != null) {
              countsPlus1[mn.id] = mn.data.builtCount + (mn.id === focusNodeId ? 1 : 0);
            }
          }
          supportedCandidates.push(
            makeCandidate(
              `step_add:${focusNodeId}:1`,
              "add_machine",
              "\u52A0\u673A\u5668",
              focusNodeId,
              focusStepName,
              `${focusStepName} \u5355\u6B65 +1 \u53F0\uFF08${formatNumber(built)} \u2192 ${formatNumber(built + 1)} \u53F0\uFF09`,
              `\u65B0\u589E 1 \u53F0 ${m?.n ?? cfg.machineId} \u53CA\u5176\u914D\u5957\u4ED3\u5BA4/\u7EBF\u5708\uFF0C\u5176\u4F59\u5DE5\u5E8F\u4FDD\u6301\u5F53\u524D\u5DF2\u5EFA\u53F0\u6570`,
              {},
              countsPlus1
            )
          );
        }
        if (!m || !r || !curPhys?.valid) {
          unsupportedCandidates.push(
            makeUnsupported(
              `upgrade_voltage:${focusNodeId}:invalid`,
              "upgrade_voltage",
              "\u5347\u538B/\u6269\u5BB9\u4F9B\u7535",
              focusNodeId,
              focusStepName,
              `${focusStepName} \u5347\u538B`,
              curPhys?.error || "\u5F53\u524D\u8BBE\u5907\u914D\u65B9\u6216\u7269\u7406\u53C2\u6570\u65E0\u6548"
            )
          );
        } else if (fixedTier(m)) {
          unsupportedCandidates.push(
            makeUnsupported(
              `upgrade_voltage:${focusNodeId}:fixed`,
              "upgrade_voltage",
              "\u5347\u538B/\u6269\u5BB9\u4F9B\u7535",
              focusNodeId,
              focusStepName,
              `${focusStepName} \u5347\u538B`,
              `\u5355\u65B9\u5757\u6216\u56FA\u5B9A\u7B49\u7EA7\u673A\u578B\uFF08\u56FA\u5B9A ${getTierName(m.tier)}\uFF09\uFF0C\u4E0D\u652F\u6301\u539F\u4F4D\u5347\u538B\uFF0C\u9700\u66F4\u6362\u9AD8\u9636\u673A\u578B\u6216\u52A0\u673A\u5668`
            )
          );
        } else if (built === 0) {
          unsupportedCandidates.push(
            makeUnsupported(
              `upgrade_voltage:${focusNodeId}:zero`,
              "upgrade_voltage",
              "\u5347\u538B/\u6269\u5BB9\u4F9B\u7535",
              focusNodeId,
              focusStepName,
              `${focusStepName} \u5347\u538B`,
              "\u8BE5\u5DE5\u5E8F\u5F53\u524D\u5DF2\u5EFA 0 \u53F0\uFF08\u672A\u5EFA\uFF09\uFF0C\u65E0\u5DF2\u88C5\u8BBE\u5907\u53EF\u539F\u4F4D\u5347\u538B\uFF0C\u8BF7\u5148\u5EFA\u9020\u8BBE\u5907"
            )
          );
        } else {
          const voltOpts = buildUpgradedVoltageConfigs(cfg, m, r, dataset, maxTier);
          if (voltOpts.length === 0) {
            const reason = cfg.voltageTier >= 14 ? "\u5DF2\u8FBE\u6700\u9AD8\u7535\u538B\u7B49\u7EA7 MAX \u4E14\u5F53\u524D\u4F9B\u7535\u5DF2\u8DD1\u6EE1\u5355\u673A\u8017\u65F6/\u5E76\u884C\u4E0A\u9650" : cfg.voltageTier >= maxTier ? `\u5DF2\u8FBE\u672C\u65B9\u6848\u79D1\u6280\u4E0A\u9650 ${getTierName(maxTier)}\uFF08\u8C03\u9AD8\u65B9\u6848\u79D1\u6280\u4E0A\u9650\u540E\u53EF\u7EE7\u7EED\u5347\u538B\uFF09` : "\u5F53\u524D\u5355\u673A\u5DF2\u8FBE 1 tick \u6700\u77ED\u8017\u65F6\u4E14\u65E0\u4E9A\u523B\u5E76\u884C\u6216\u53D7\u5E76\u884C\u4ED3\u9650\u5236\uFF0C\u5355\u7EAF\u5347\u538B\u65E0\u6CD5\u63D0\u9AD8\u4EA7\u7387";
            unsupportedCandidates.push(
              makeUnsupported(
                `upgrade_voltage:${focusNodeId}:maxed`,
                "upgrade_voltage",
                "\u5347\u538B/\u6269\u5BB9\u4F9B\u7535",
                focusNodeId,
                focusStepName,
                `${focusStepName} \u5347\u538B`,
                reason
              )
            );
          } else {
            voltOpts.forEach((vo, idx) => {
              const cand = makeCandidate(
                `upgrade_voltage:${focusNodeId}:${idx}`,
                "upgrade_voltage",
                "\u5347\u538B/\u6269\u5BB9\u4F9B\u7535",
                focusNodeId,
                focusStepName,
                `${focusStepName} ${vo.label}`,
                vo.condition,
                { [focusNodeId]: vo.patch }
              );
              const redundant = supportedCandidates.some(
                (prev) => prev.kind === "upgrade_voltage" && prev.nodeId === focusNodeId && prev.meetsAllTargets === cand.meetsAllTargets && Math.abs(prev.afterMaxRate - cand.afterMaxRate) <= 1e-4 && prev.operatingEUt <= cand.operatingEUt + 1
              );
              if (!redundant) supportedCandidates.push(cand);
            });
          }
        }
        if (!m || !r || !curPhys?.valid) {
          unsupportedCandidates.push(
            makeUnsupported(
              `upgrade_parallel:${focusNodeId}:invalid`,
              "upgrade_parallel",
              "\u63D0\u9AD8\u5355\u673A\u5E76\u884C",
              focusNodeId,
              focusStepName,
              `${focusStepName} \u63D0\u9AD8\u5355\u673A\u5E76\u884C`,
              "\u5F53\u524D\u8BBE\u5907\u914D\u7F6E\u65E0\u6548"
            )
          );
        } else if (!m.multi || !m.supportsParallelHatch) {
          unsupportedCandidates.push(
            makeUnsupported(
              `upgrade_parallel:${focusNodeId}:unsupported`,
              "upgrade_parallel",
              "\u63D0\u9AD8\u5355\u673A\u5E76\u884C",
              focusNodeId,
              focusStepName,
              `${focusStepName} \u63D0\u9AD8\u5355\u673A\u5E76\u884C`,
              "\u8BE5\u673A\u578B\u4E0D\u652F\u6301\u5916\u63A5\u5E76\u884C\u63A7\u5236\u4ED3\uFF08\u5E76\u884C\u5EA6\u7531\u673A\u578B/\u7EBF\u5708/\u914D\u65B9\u56FA\u5B9A\uFF09"
            )
          );
        } else if (built === 0) {
          unsupportedCandidates.push(
            makeUnsupported(
              `upgrade_parallel:${focusNodeId}:zero`,
              "upgrade_parallel",
              "\u63D0\u9AD8\u5355\u673A\u5E76\u884C",
              focusNodeId,
              focusStepName,
              `${focusStepName} \u63D0\u9AD8\u5355\u673A\u5E76\u884C`,
              "\u8BE5\u5DE5\u5E8F\u5F53\u524D\u5DF2\u5EFA 0 \u53F0\uFF08\u672A\u5EFA\uFF09\uFF0C\u65E0\u5DF2\u88C5\u8BBE\u5907\u53EF\u5347\u7EA7\u5E76\u884C\u4ED3"
            )
          );
        } else {
          const maxAllowedPar = maxParallel(maxTier);
          const nextPresets = PARALLEL_PRESETS.filter(
            (p) => p > cfg.parallelLimit && p <= maxAllowedPar
          );
          if (nextPresets.length === 0) {
            unsupportedCandidates.push(
              makeUnsupported(
                `upgrade_parallel:${focusNodeId}:maxed`,
                "upgrade_parallel",
                "\u63D0\u9AD8\u5355\u673A\u5E76\u884C",
                focusNodeId,
                focusStepName,
                `${focusStepName} \u63D0\u9AD8\u5355\u673A\u5E76\u884C`,
                `\u5355\u673A\u5E76\u884C\u4E0A\u9650\u5DF2\u8FBE\u5F53\u524D\u79D1\u6280\u4E0A\u9650\u5141\u8BB8\u7684\u6700\u5927\u503C\uFF08${cfg.parallelLimit}\uFF09`
              )
            );
          } else {
            let addedParCand = 0;
            let lastParReason = "";
            for (const nextPar of nextPresets) {
              const testPhys = computeMachinePhysics(r, m, { ...cfg, parallelLimit: nextPar });
              if (testPhys.valid && testPhys.craftsPerSec > curPhys.craftsPerSec * (1 + EPS2)) {
                const phId = parallelHatch(nextPar);
                const phName = phId ? dataset.getResourceName("item", phId) : `\u5E76\u884C ${nextPar}`;
                supportedCandidates.push(
                  makeCandidate(
                    `upgrade_parallel:${focusNodeId}:${nextPar}`,
                    "upgrade_parallel",
                    "\u63D0\u9AD8\u5355\u673A\u5E76\u884C",
                    focusNodeId,
                    focusStepName,
                    `${focusStepName} \u5E76\u884C\u4E0A\u9650 ${cfg.parallelLimit} \u2192 ${nextPar}\uFF08${phName}\uFF09`,
                    `\u9700\u4E3A\u5DF2\u5EFA\u8BBE\u5907\u66F4\u6362\u4E3A ${phName}\uFF0C\u5E76\u786E\u4FDD\u8F93\u5165/\u8F93\u51FA\u4ED3\u5355\u6279\u5BB9\u91CF\u8DB3\u4EE5\u5BB9\u7EB3 ${testPhys.totalParallel} \u5E76\u884C\u541E\u5410`,
                    { [focusNodeId]: { parallelLimit: nextPar } }
                  )
                );
                addedParCand++;
                if (addedParCand >= 2) break;
              } else {
                if ((cfg.availableCrafts ?? 0) > 0 && cfg.availableCrafts <= cfg.parallelLimit) {
                  lastParReason = `\u53D7\u300C\u6BCF\u6279\u53EF\u7528\u914D\u65B9\u5957\u6570\u300D\uFF08${cfg.availableCrafts} \u5957\uFF09\u9650\u5236\uFF0C\u9700\u5148\u653E\u5BBD\u6BCF\u6279\u5957\u6570\u9650\u5236`;
                } else {
                  lastParReason = `\u5F53\u524D\u4F9B\u7535\u9884\u7B97\uFF08${getTierName(cfg.voltageTier)} ${formatAmpsBadge(cfg.amps)}\uFF09\u4EC5\u591F\u9A71\u52A8 ${curPhys.hatchParallel} \u8DEF\u5E76\u884C\uFF08\u672A\u8DD1\u6EE1\u73B0\u6709\u4E0A\u9650 ${cfg.parallelLimit}\uFF09\uFF0C\u5355\u6362\u66F4\u5927\u5E76\u884C\u4ED3\u4E0D\u63D0\u901F\uFF0C\u9700\u5148\u5347\u538B\u6216\u6269\u5BB9\u4F9B\u7535`;
                }
              }
            }
            if (addedParCand === 0) {
              unsupportedCandidates.push(
                makeUnsupported(
                  `upgrade_parallel:${focusNodeId}:power_capped`,
                  "upgrade_parallel",
                  "\u63D0\u9AD8\u5355\u673A\u5E76\u884C",
                  focusNodeId,
                  focusStepName,
                  `${focusStepName} \u63D0\u9AD8\u5355\u673A\u5E76\u884C`,
                  lastParReason || "\u63D0\u9AD8\u5E76\u884C\u4ED3\u4E0A\u9650\u672A\u5E26\u6765\u5355\u673A\u4EA7\u7387\u63D0\u5347"
                )
              );
            }
          }
        }
        if (!m || !r || !curPhys?.valid) {
          unsupportedCandidates.push(
            makeUnsupported(
              `upgrade_coil:${focusNodeId}:invalid`,
              "upgrade_coil",
              "\u6362\u7EBF\u5708",
              focusNodeId,
              focusStepName,
              `${focusStepName} \u6362\u7EBF\u5708`,
              "\u5F53\u524D\u8BBE\u5907\u914D\u7F6E\u65E0\u6548"
            )
          );
        } else if (!m.multi || !m.supportsCoil) {
          unsupportedCandidates.push(
            makeUnsupported(
              `upgrade_coil:${focusNodeId}:unsupported`,
              "upgrade_coil",
              "\u6362\u7EBF\u5708",
              focusNodeId,
              focusStepName,
              `${focusStepName} \u6362\u7EBF\u5708`,
              "\u8BE5\u673A\u578B\u65E0\u52A0\u70ED\u7EBF\u5708\u7ED3\u6784\uFF0C\u4E0D\u652F\u6301\u901A\u8FC7\u66F4\u6362\u7EBF\u5708\u63D0\u901F\u6216\u8282\u80FD"
            )
          );
        } else if (built === 0) {
          unsupportedCandidates.push(
            makeUnsupported(
              `upgrade_coil:${focusNodeId}:zero`,
              "upgrade_coil",
              "\u6362\u7EBF\u5708",
              focusNodeId,
              focusStepName,
              `${focusStepName} \u6362\u7EBF\u5708`,
              "\u8BE5\u5DE5\u5E8F\u5F53\u524D\u5DF2\u5EFA 0 \u53F0\uFF08\u672A\u5EFA\uFF09\uFF0C\u65E0\u5DF2\u88C5\u8BBE\u5907\u53EF\u66F4\u6362\u7EBF\u5708"
            )
          );
        } else if (m.id === "gtceu:dimensionally_transcendent_plasma_forge" && r.t === "gtceu:stellar_forge") {
          unsupportedCandidates.push(
            makeUnsupported(
              `upgrade_coil:${focusNodeId}:uruium_only`,
              "upgrade_coil",
              "\u6362\u7EBF\u5708",
              focusNodeId,
              focusStepName,
              `${focusStepName} \u6362\u7EBF\u5708`,
              "\u8D85\u7EF4\u5EA6\u7B49\u79BB\u5B50\u953B\u7089\u8FD0\u884C\u6052\u661F\u70ED\u80FD\u7194\u70BC\u914D\u65B9\u65F6\u56FA\u5B9A\u8981\u6C42\u8D85\u7EA7\u70ED\u5BB9\u7EBF\u5708 (273K)"
            )
          );
        } else {
          const coilBlocks = cfg.coilCount && cfg.coilCount > 0 ? cfg.coilCount : defaultCoilCount(m);
          const seenPerf = /* @__PURE__ */ new Set();
          const fasterCoils = [];
          const greenerCoils = [];
          for (const c of GTL_COILS) {
            if (c.index === cfg.coilIndex) continue;
            const ph = computeMachinePhysics(r, m, { ...cfg, coilIndex: c.index });
            if (!ph.valid) continue;
            const perfKey = `${ph.craftsPerSec.toPrecision(8)}|${ph.actualEUt}`;
            if (seenPerf.has(perfKey)) continue;
            seenPerf.add(perfKey);
            if (ph.craftsPerSec > curPhys.craftsPerSec * (1 + EPS2)) {
              fasterCoils.push({ coil: c, speed: ph.craftsPerSec, eut: ph.actualEUt });
            } else if (ph.craftsPerSec >= curPhys.craftsPerSec * (1 - EPS2) && ph.actualEUt < curPhys.actualEUt * (1 - EPS2)) {
              greenerCoils.push({ coil: c, speed: ph.craftsPerSec, eut: ph.actualEUt });
            }
          }
          const pickedCoils = [];
          if (fasterCoils.length > 0) {
            pickedCoils.push(fasterCoils[0].coil);
            if (fasterCoils.length > 1) pickedCoils.push(fasterCoils[fasterCoils.length - 1].coil);
          }
          if (greenerCoils.length > 0) {
            greenerCoils.sort((a, b) => a.eut - b.eut);
            if (!pickedCoils.some((x) => x.index === greenerCoils[0].coil.index)) {
              pickedCoils.push(greenerCoils[0].coil);
            }
          }
          if (pickedCoils.length === 0) {
            const curCoilName = GTL_COILS[cfg.coilIndex]?.name ?? "\u5F53\u524D\u7EBF\u5708";
            unsupportedCandidates.push(
              makeUnsupported(
                `upgrade_coil:${focusNodeId}:maxed`,
                "upgrade_coil",
                "\u6362\u7EBF\u5708",
                focusNodeId,
                focusStepName,
                `${focusStepName} \u6362\u7EBF\u5708`,
                `\u5F53\u524D\u300C${curCoilName}\u300D\u5DF2\u8FBE\u8BE5\u673A\u578B/\u914D\u65B9\u7684\u6700\u9AD8\u6709\u6548\u7EBF\u5708\u63D0\u901F\u4E0E\u8282\u80FD\u6863\u4F4D\uFF0C\u6362\u5176\u4ED6\u7EBF\u5708\u65E0\u989D\u5916\u6536\u76CA`
              )
            );
          } else {
            for (const c of pickedCoils) {
              supportedCandidates.push(
                makeCandidate(
                  `upgrade_coil:${focusNodeId}:${c.index}`,
                  "upgrade_coil",
                  "\u6362\u7EBF\u5708",
                  focusNodeId,
                  focusStepName,
                  `${focusStepName} \u6362\u4E3A ${c.name} (${c.temperature}K)`,
                  `\u9700\u5C06\u5DF2\u5EFA\u8BBE\u5907\u7EBF\u5708\u66FF\u6362\u4E3A ${c.name}\uFF08\u5355\u673A \xD7${coilBlocks} \u5757\uFF09`,
                  { [focusNodeId]: { coilIndex: c.index, coilCount: coilBlocks } }
                )
              );
            }
          }
        }
      }
    }
    const fullBalCand = supportedCandidates.find((c) => c.id === "full_balance");
    if (fullBalCand && unknownBuiltNodeIds.length === 0) {
      const pureUpgrades = supportedCandidates.filter(
        (c) => (c.kind === "upgrade_voltage" || c.kind === "upgrade_parallel" || c.kind === "upgrade_coil") && c.netGainPerSec > 1e-6 && !c.meetsAllTargets && c.nodeConfigPatches
      );
      for (const up of pureUpgrades.slice(0, 2)) {
        const patches = up.nodeConfigPatches;
        const bSolve = balances.get(patches);
        const hybridCounts = {};
        let hybridAdded = 0;
        for (const n of installedNodes) {
          if (n.data.nodeType !== "machine") continue;
          const b = n.data.builtCount ?? 0;
          const req = bSolve.nodes[n.id]?.ceilMachineCount ?? 0;
          const exp = n.id === up.nodeId ? Math.max(b, req) : b + Math.max(0, req - b);
          hybridCounts[n.id] = exp;
          hybridAdded += Math.max(0, exp - b);
        }
        if (hybridAdded < fullBalCand.addedMachinesCount) {
          const hybrid = makeCandidate(
            `${up.id}:with_balance`,
            up.kind,
            `${up.kindLabel}+\u8865\u9F50`,
            up.nodeId,
            up.stepName,
            `${up.title} + \u5176\u4F59\u7F3A\u53E3\u914D\u5E73\uFF08\u5C11\u5EFA ${fullBalCand.addedMachinesCount - hybridAdded} \u53F0\uFF09`,
            `${up.requiredCondition}\uFF0C\u5E76\u6309\u914D\u5E73\u8865\u9F50\u5176\u4F59\u7F3A\u53E3\u673A\u5668\uFF08\u5171\u65B0\u589E +${hybridAdded} \u53F0\uFF09`,
            patches,
            hybridCounts
          );
          if (hybrid.meetsAllTargets) {
            supportedCandidates.push(hybrid);
          }
        }
      }
    }
    const defaultCandId = supportedCandidates.some((c) => c.id === "saved_plan") ? "saved_plan" : "full_balance";
    const requestedCandId = (isPreview ? draft.selectedCandidateId : plan.expansionMeta?.selectedCandidateId) ?? defaultCandId;
    const activeCand = supportedCandidates.find((c) => c.id === requestedCandId) ?? supportedCandidates.find((c) => c.id === defaultCandId) ?? supportedCandidates[0];
    const activePatches = activeCand?.nodeConfigPatches ?? {};
    const postNodesForBalance = installedNodes.map((n) => {
      if (n.data.nodeType !== "machine") return n;
      const p = activePatches[n.id];
      return p ? { ...n, data: { ...n.data, ...p } } : n;
    });
    const postBalanceSolve = balanceFor(activePatches, postNodesForBalance);
    const postById = new Map(postNodesForBalance.map((n) => [n.id, n]));
    const postNodesWithBuiltCaps = postNodesForBalance.map((n) => {
      if (n.data.nodeType !== "machine") return n;
      const inst = installedById.get(n.id).data;
      const built = inst.builtCount;
      const req = postBalanceSolve.nodes[n.id]?.ceilMachineCount ?? 0;
      const explicitExp = activeCand?.nodeExpandedCounts?.[n.id];
      const expCount = explicitExp != null ? explicitExp : built != null ? built + Math.max(0, req - built) : req;
      return {
        ...n,
        data: {
          ...n.data,
          // Keep null if built is unknown AND candidate wasn't explicitly pinned, wait:
          // For post-expansion ceiling verification ("扩产后上限"), if unknown built is assumed upgraded to at least req (built>=0 -> max(built, req) >= req), expCount = req is the lower bound of post-expansion machines!
          builtCount: expCount
        }
      };
    });
    const postEval = evaluateTargetsUnderBuiltCaps(
      { ...installedPlanForTargetBalance, nodes: postNodesWithBuiltCaps, solveMode: "capacity" },
      outputTargetsMap,
      ctx
    );
    const postCapSolve = postEval.capSolve;
    const postTargetRunSolve = solveProductionPlan(
      { ...installedPlanForTargetBalance, nodes: postNodesWithBuiltCaps, solveMode: "balance" },
      ctx,
      { respectBuiltCaps: true }
    );
    const targetChecks = [];
    if (outputTargetsMap.size > 0) {
      for (const [k, tRate] of outputTargetsMap) {
        const { kind, id } = parseResourceKey(k);
        targetChecks.push({
          key: k,
          resourceKind: kind,
          resourceId: id,
          name: dataset.getResourceName(kind, id),
          targetRate: tRate,
          currentMaxRate: currentEval.maxByTarget.get(k) ?? 0,
          currentDeficit: currentEval.deficitByTarget.get(k) ?? tRate,
          currentMet: currentEval.metByTarget.get(k) ?? false,
          postMaxRate: postEval.maxByTarget.get(k) ?? 0,
          postDeficit: postEval.deficitByTarget.get(k) ?? tRate,
          postMet: postEval.metByTarget.get(k) ?? false
        });
      }
    } else {
      for (const po of postCapSolve.capacity?.primaryOutputs ?? []) {
        const curPo = currentCapSolve.capacity?.primaryOutputs.find((x) => x.key === po.key);
        targetChecks.push({
          key: po.key,
          resourceKind: po.resourceKind,
          resourceId: po.resourceId,
          name: dataset.getResourceName(po.resourceKind, po.resourceId),
          targetRate: 0,
          currentMaxRate: curPo?.ratePerSec ?? 0,
          currentDeficit: 0,
          currentMet: currentEval.verified,
          postMaxRate: po.ratePerSec,
          postDeficit: 0,
          postMet: postEval.verified
        });
      }
    }
    const activeBomSteps = [];
    let totalBuiltKnown = 0;
    let totalRequired = 0;
    let totalAdded = 0;
    let totalExpanded = 0;
    let estimatedAddedMin = 0;
    let estimatedAddedMax = 0;
    const unknownActiveNodeIds = [];
    let hasInvalidRequiredMachine = false;
    for (const origN of machineNodes) {
      const inst = installedById.get(origN.id).data;
      const postCfg = postById.get(origN.id).data;
      const postBalNode = postBalanceSolve.nodes[origN.id];
      const reqCeil = postBalNode?.ceilMachineCount ?? 0;
      const built = inst.builtCount;
      if (postBalNode && !postBalNode.physics.valid && (reqCeil > 0 || (built ?? 0) > 0)) {
        hasInvalidRequiredMachine = true;
      }
      const explicitExp = activeCand?.nodeExpandedCounts?.[origN.id];
      let added = 0;
      let expanded = 0;
      if (built != null) {
        totalBuiltKnown += built;
        if (explicitExp != null) {
          expanded = Math.max(built, explicitExp);
          added = Math.max(0, expanded - built);
        } else {
          added = Math.max(0, reqCeil - built);
          expanded = built + added;
        }
        estimatedAddedMin += added;
        estimatedAddedMax += added;
      } else {
        if (reqCeil > 0) unknownActiveNodeIds.push(origN.id);
        added = reqCeil;
        expanded = reqCeil;
        estimatedAddedMin += 0;
        estimatedAddedMax += reqCeil;
      }
      totalRequired += reqCeil;
      totalAdded += built != null ? added : 0;
      totalExpanded += expanded;
      activeBomSteps.push({
        nodeId: origN.id,
        stepName: stepNamesById.get(origN.id) ?? origN.id,
        recipeId: postCfg.recipeId,
        oldCount: built ?? 0,
        newCount: expanded,
        oldCfg: inst,
        newCfg: postCfg
      });
    }
    const activeBom = computeBomDiffAndFull(activeBomSteps, dataset, confirmReuseRemoved);
    const curBnSummary = (currentCapSolve.capacity?.bottlenecks ?? []).map((b) => b.label).join("\u3001") || "\u4E0B\u6E38\u6216\u4F9B\u6599\u7EA6\u675F";
    const postBnSummary = (postCapSolve.capacity?.bottlenecks ?? []).map((b) => b.label).join("\u3001") || "\u4E0B\u6E38\u6216\u4F9B\u6599\u7EA6\u675F";
    const nodeRows = {};
    machineNodes.forEach((origN, idx) => {
      const inst = installedById.get(origN.id).data;
      const postCfg = postById.get(origN.id).data;
      const m = dataset.machinesById.get(postCfg.machineId);
      const stepName = stepNamesById.get(origN.id) ?? origN.id;
      const postBalNode = postBalanceSolve.nodes[origN.id];
      const curCapNode = currentCapSolve.nodes[origN.id];
      const postCapNode = postCapSolve.nodes[origN.id];
      const targetRunNode = postTargetRunSolve.nodes[origN.id];
      const ph = postBalNode?.physics;
      const validPhysics = !!ph?.valid;
      const reqExact = postBalNode?.machineCount ?? 0;
      const reqCeil = postBalNode?.ceilMachineCount ?? 0;
      const built = inst.builtCount ?? null;
      const builtKnown = built != null;
      const explicitExp = activeCand?.nodeExpandedCounts?.[origN.id];
      const expandedCount = built != null ? explicitExp != null ? Math.max(built, explicitExp) : built + Math.max(0, reqCeil - built) : reqCeil;
      const addedCount = built != null ? Math.max(0, expandedCount - built) : 0;
      const surplusCount = built != null ? Math.max(0, built - reqCeil) : 0;
      const minAddedCount = built != null ? addedCount : 0;
      const maxAddedCount = built != null ? addedCount : reqCeil;
      const upgraded = isConfigHardwareChanged(inst, postCfg);
      const upgradeSummary = upgraded ? describeHardwareUpgrade(inst, postCfg) : void 0;
      let badgeText;
      let deltaText;
      if (!validPhysics) {
        badgeText = "\u914D\u7F6E\u65E0\u6548";
        deltaText = `\u914D\u7F6E\u65E0\u6548\uFF08${ph?.error || "\u8BF7\u68C0\u67E5\u4F9B\u7535/\u7EBF\u5708"}\uFF09`;
      } else if (!builtKnown) {
        badgeText = `?\u2192${formatNumber(reqCeil)}\u53F0`;
        deltaText = `\u5DF2\u5EFA\u672A\u586B \u2192 \u6240\u9700 ${formatNumber(reqCeil)} \u53F0\uFF08\u4F30\u7B97\u65B0\u589E 0~${formatNumber(reqCeil)} \u53F0\uFF09`;
      } else if (addedCount > 0) {
        badgeText = `${formatNumber(built)}\u2192${formatNumber(expandedCount)}\u53F0(+${formatNumber(addedCount)})`;
        deltaText = `${formatNumber(built)} \u2192 ${formatNumber(expandedCount)} \u53F0\uFF08+${formatNumber(addedCount)}${built === 0 ? " \xB7 \u539F\u672A\u5EFA" : ""}\uFF09`;
      } else if (upgraded) {
        badgeText = `\u5347 ${formatNumber(built)}\u53F0`;
        deltaText = `${formatNumber(built)} \u2192 ${formatNumber(expandedCount)} \u53F0\uFF08+0 \xB7 \u539F\u4F4D\u5347\u7EA7\uFF1A${upgradeSummary}\uFF09`;
      } else if (surplusCount > 0) {
        badgeText = `${formatNumber(built)}\u2192${formatNumber(reqCeil)}\u53F0(\u4F59${formatNumber(surplusCount)})`;
        deltaText = `\u5DF2\u5EFA ${formatNumber(built)} \u53F0 / \u6240\u9700 ${formatNumber(reqCeil)} \u53F0\uFF08+0 \xB7 \u4FDD\u7559\u5BCC\u4F59 ${formatNumber(surplusCount)} \u53F0\uFF09`;
      } else if (postCfg.pinnedCount != null) {
        badgeText = `\u9501\xD7${formatNumber(postCfg.pinnedCount)}\u53F0`;
        deltaText = `${formatNumber(built)} \u2192 ${formatNumber(expandedCount)} \u53F0\uFF08+0 \xB7 \u6EE1\u8F7D\u9501\u5B9A\uFF09`;
      } else {
        badgeText = `${formatNumber(built)}\u2192${formatNumber(expandedCount)}\u53F0`;
        deltaText = `${formatNumber(built)} \u2192 ${formatNumber(expandedCount)} \u53F0\uFF08+0\uFF09`;
      }
      let currentCapUtil;
      if (!validPhysics) {
        currentCapUtil = {
          condition: "current_cap",
          conditionLabel: "\u73B0\u6709\u8BBE\u5907\u6700\u5927\u4EA7\u80FD\u8BD5\u7B97",
          hasPercent: false,
          utilization: 0,
          activeMachines: 0,
          availableMachines: built,
          idleMachines: 0,
          isBottleneck: false,
          statusText: "\u914D\u7F6E\u65E0\u6548",
          reason: ph?.error || "\u8BBE\u5907\u4F9B\u7535\u6216\u53C2\u6570\u65E0\u6548"
        };
      } else if (!builtKnown) {
        currentCapUtil = {
          condition: "current_cap",
          conditionLabel: "\u73B0\u6709\u8BBE\u5907\u6700\u5927\u4EA7\u80FD\u8BD5\u7B97",
          hasPercent: false,
          utilization: 0,
          activeMachines: curCapNode?.machineCount ?? 0,
          availableMachines: null,
          idleMachines: 0,
          isBottleneck: false,
          statusText: "\u672A\u586B\u5DF2\u5EFA\u53F0\u6570\uFF08\u672A\u77E5\uFF09",
          reason: `\u5C1A\u672A\u586B\u5199\u5DF2\u5EFA\u53F0\u6570\uFF0C\u6309\u76EE\u6807\u4F30\u7B97\u7EA6\u9700 ${formatNumber(reqCeil)} \u53F0`
        };
      } else if (built === 0) {
        const isBn = !!curCapNode?.isBottleneck || reqCeil > 0;
        currentCapUtil = {
          condition: "current_cap",
          conditionLabel: "\u73B0\u6709\u8BBE\u5907\u6700\u5927\u4EA7\u80FD\u8BD5\u7B97",
          hasPercent: false,
          utilization: 0,
          activeMachines: 0,
          availableMachines: 0,
          idleMachines: 0,
          isBottleneck: isBn,
          statusText: isBn ? "\u672A\u5EFA\uFF080 \u53F0 \xB7 \u9650\u5236\u4EA7\u51FA\uFF09" : "\u672A\u5EFA\uFF080 \u53F0 \xB7 \u5F53\u524D\u65E0\u9700\u8FD0\u884C\uFF09",
          reason: isBn ? "\u5F53\u524D\u5DE5\u5E8F\u5DF2\u5EFA 0 \u53F0\uFF0C\u963B\u65AD\u8BE5\u5DE5\u827A\u8DEF\u5F84\u4EA7\u51FA" : "\u5F53\u524D\u76EE\u6807\u65E0\u9700\u6B64\u5DE5\u5E8F\u53C2\u4E0E"
        };
      } else {
        const act = curCapNode?.machineCount ?? 0;
        const util = Math.min(1, act / built);
        const idle = Math.max(0, built - act);
        const isBn = !!curCapNode?.isBottleneck;
        const pctStr = `${Math.round(util * 1e3) / 10}%`;
        currentCapUtil = {
          condition: "current_cap",
          conditionLabel: "\u73B0\u6709\u8BBE\u5907\u6700\u5927\u4EA7\u80FD\u8BD5\u7B97",
          hasPercent: true,
          utilization: util,
          activeMachines: act,
          availableMachines: built,
          idleMachines: idle,
          isBottleneck: isBn,
          statusText: isBn ? `\u6EE1\u8F7D ${pctStr}\uFF08${formatNumber(act)}/${formatNumber(built)} \u53F0\uFF09[\u74F6\u9888]` : `\u8D1F\u8F7D ${pctStr}\uFF08\u8FD0\u884C ${formatNumber(act)}/${formatNumber(built)} \u53F0 \xB7 \u95F2\u7F6E ${formatNumber(idle)} \u53F0\uFF09`,
          reason: isBn ? `\u5DF2\u5EFA ${formatNumber(built)} \u53F0\u5168\u90E8\u6EE1\u8F7D\uFF0C\u76F4\u63A5\u9650\u5236\u5F53\u524D\u6574\u7EBF\u6700\u9AD8\u4EA7\u80FD` : postCfg.pinnedCount != null ? `\u53D7\u6EE1\u8F7D\u9501\u5B9A \xD7${formatNumber(postCfg.pinnedCount)} \u53F0\u7B49\u5F0F\u7EA6\u675F` : act <= EPS2 ? "\u5F53\u524D\u65E0\u4E0B\u6E38\u6D41\u91CF\u6216\u53D7\u96F6\u4EA7\u80FD\u74F6\u9888\u963B\u65AD" : `\u53D7\u9650\u5236\u7EA6\u675F\uFF08${curBnSummary}\uFF09\u5C01\u9876\uFF0C\u5269\u4F59 ${formatNumber(idle)} \u53F0\u95F2\u7F6E\u4F59\u91CF`
        };
      }
      let targetRunUtil;
      if (!validPhysics) {
        targetRunUtil = {
          condition: "target",
          conditionLabel: "\u6269\u4EA7\u540E\u6309\u76EE\u6807\u4EA7\u91CF\u8FD0\u884C",
          hasPercent: false,
          utilization: 0,
          activeMachines: 0,
          availableMachines: expandedCount,
          idleMachines: 0,
          isBottleneck: false,
          statusText: "\u914D\u7F6E\u65E0\u6548",
          reason: ph?.error || "\u8BBE\u5907\u4F9B\u7535\u6216\u53C2\u6570\u65E0\u6548"
        };
      } else if (expandedCount === 0) {
        targetRunUtil = {
          condition: "target",
          conditionLabel: "\u6269\u4EA7\u540E\u6309\u76EE\u6807\u4EA7\u91CF\u8FD0\u884C",
          hasPercent: false,
          utilization: 0,
          activeMachines: 0,
          availableMachines: 0,
          idleMachines: 0,
          isBottleneck: reqCeil > 0,
          statusText: reqCeil > 0 ? "\u672A\u5EFA\uFF080 \u53F0 \xB7 \u672A\u8865\u9F50\uFF09" : "\u672A\u5EFA\uFF080 \u53F0 \xB7 \u65E0\u9700\u8FD0\u884C\uFF09",
          reason: reqCeil > 0 ? "\u5019\u9009\u65B9\u6848\u5C1A\u672A\u4E3A\u8BE5\u5DE5\u5E8F\u914D\u7F6E\u673A\u5668" : "\u5F53\u524D\u76EE\u6807\u65E0\u9700\u6B64\u5DE5\u5E8F\u8FD0\u884C"
        };
      } else {
        const act = targetRunNode?.machineCount ?? reqExact;
        const util = Math.min(1, act / expandedCount);
        const idle = Math.max(0, expandedCount - act);
        const pctStr = `${Math.round(util * 1e3) / 10}%`;
        const unknownTag = !builtKnown ? " [\u6309\u8865\u9F50\u4F30\u7B97]" : "";
        targetRunUtil = {
          condition: "target",
          conditionLabel: "\u6269\u4EA7\u540E\u6309\u76EE\u6807\u4EA7\u91CF\u8FD0\u884C",
          hasPercent: true,
          utilization: util,
          activeMachines: act,
          availableMachines: expandedCount,
          idleMachines: idle,
          isBottleneck: !postEval.allMet && util >= 0.9999,
          statusText: `\u76EE\u6807\u8D1F\u8F7D ${pctStr}\uFF08\u8FD0\u884C ${formatNumber(act)}/${formatNumber(expandedCount)} \u53F0 \xB7 \u4F59\u91CF ${formatNumber(idle)} \u53F0\uFF09${unknownTag}`,
          reason: !builtKnown ? `\u5DF2\u5EFA\u53F0\u6570\u672A\u586B\uFF0C\u6309\u6269\u4EA7\u540E ${formatNumber(expandedCount)} \u53F0\u7A33\u6001\u8FD0\u884C\u4F30\u7B97` : surplusCount > 0 ? `\u4FDD\u7559\u539F\u6709\u5BCC\u4F59 ${formatNumber(surplusCount)} \u53F0\uFF0C\u6309\u76EE\u6807\u8FD0\u884C\u95F2\u7F6E ${formatNumber(idle)} \u53F0` : !postEval.allMet && util >= 0.9999 ? `\u8BE5\u5019\u9009\u4E0B\u672C\u5DE5\u5E8F\u6EE1\u8F7D\u4ECD\u672A\u8FBE\u76EE\u6807\uFF08\u7406\u8BBA\u9700 ${formatNumber(reqExact)} \u53F0\uFF09` : `\u6EE1\u8DB3\u76EE\u6807\u7A33\u6001\u8FD0\u884C\uFF0C\u53D6\u6574\u95F2\u7F6E\u4F59\u91CF ${formatNumber(idle)} \u53F0`
        };
      }
      let postCapUtil;
      if (!validPhysics) {
        postCapUtil = {
          condition: "post_cap",
          conditionLabel: "\u6269\u4EA7\u540E\u6700\u5927\u4EA7\u80FD\u8BD5\u7B97",
          hasPercent: false,
          utilization: 0,
          activeMachines: 0,
          availableMachines: expandedCount,
          idleMachines: 0,
          isBottleneck: false,
          statusText: "\u914D\u7F6E\u65E0\u6548",
          reason: ph?.error || "\u8BBE\u5907\u4F9B\u7535\u6216\u53C2\u6570\u65E0\u6548"
        };
      } else if (expandedCount === 0) {
        postCapUtil = {
          condition: "post_cap",
          conditionLabel: "\u6269\u4EA7\u540E\u6700\u5927\u4EA7\u80FD\u8BD5\u7B97",
          hasPercent: false,
          utilization: 0,
          activeMachines: 0,
          availableMachines: 0,
          idleMachines: 0,
          isBottleneck: !!postCapNode?.isBottleneck,
          statusText: postCapNode?.isBottleneck ? "\u672A\u5EFA\uFF080 \u53F0 \xB7 \u74F6\u9888\uFF09" : "\u672A\u5EFA\uFF080 \u53F0\uFF09",
          reason: postCapNode?.isBottleneck ? "\u672A\u5EFA\u5DE5\u5E8F\u9650\u5236\u6574\u7EBF\u6700\u5927\u4EA7\u80FD\u4E3A 0" : "\u672A\u53C2\u4E0E\u5F53\u524D\u4EA7\u51FA\u8DEF\u5F84"
        };
      } else {
        const act = postCapNode?.machineCount ?? 0;
        const util = Math.min(1, act / expandedCount);
        const idle = Math.max(0, expandedCount - act);
        const isBn = !!postCapNode?.isBottleneck;
        const pctStr = `${Math.round(util * 1e3) / 10}%`;
        postCapUtil = {
          condition: "post_cap",
          conditionLabel: "\u6269\u4EA7\u540E\u6700\u5927\u4EA7\u80FD\u8BD5\u7B97",
          hasPercent: true,
          utilization: util,
          activeMachines: act,
          availableMachines: expandedCount,
          idleMachines: idle,
          isBottleneck: isBn,
          statusText: isBn ? `\u6EE1\u8F7D ${pctStr}\uFF08${formatNumber(act)}/${formatNumber(expandedCount)} \u53F0\uFF09[\u4E0B\u4E00\u74F6\u9888]` : `\u6700\u5927\u8BD5\u7B97 ${pctStr}\uFF08\u8FD0\u884C ${formatNumber(act)}/${formatNumber(expandedCount)} \u53F0 \xB7 \u4F59\u91CF ${formatNumber(idle)} \u53F0\uFF09`,
          reason: isBn ? postEval.allMet ? "\u672C\u6B21\u6269\u4EA7\u8FBE\u6807\u540E\u7684\u4E0B\u4E00\u5904\u4E0A\u9650\u74F6\u9888\uFF08\u65E0\u9700\u52A0\u5165\u672C\u6B21\u8BA2\u5355\uFF09" : "\u6269\u4EA7\u540E\u4ECD\u6EE1\u8F7D\u53D7\u9650\uFF0C\u9700\u7EE7\u7EED\u6269\u5EFA\u624D\u80FD\u8FBE\u6807" : `\u53D7\u4E0B\u4E00\u5904\u9650\u5236\u7EA6\u675F\uFF08${postBnSummary}\uFF09\u5C01\u9876\uFF0C\u95F2\u7F6E\u4F59\u91CF ${formatNumber(idle)} \u53F0`
        };
      }
      nodeRows[origN.id] = {
        nodeId: origN.id,
        stepIndex: idx,
        stepName,
        machineId: postCfg.machineId,
        machineName: m?.n ?? postCfg.machineId,
        recipeId: postCfg.recipeId,
        multi: !!m?.multi,
        builtKnown,
        builtCount: built,
        requiredExact: reqExact,
        requiredCount: reqCeil,
        addedCount,
        expandedCount,
        surplusCount,
        minAddedCount,
        maxAddedCount,
        pinnedCount: postCfg.pinnedCount ?? null,
        upgraded,
        upgradeSummary,
        singleParallel: ph?.totalParallel ?? 1,
        parallelLimit: postCfg.parallelLimit,
        voltageTier: postCfg.voltageTier,
        tierName: getTierName(postCfg.voltageTier),
        amps: postCfg.amps,
        actualDuration: ph?.actualDuration ?? 0,
        actualEUt: ph?.actualEUt ?? 0,
        coilName: m && machineRules(m).supportsCoil ? GTL_COILS[postCfg.coilIndex]?.name : void 0,
        validPhysics,
        physicsError: ph?.error,
        badgeText,
        deltaText,
        currentCapUtil,
        targetRunUtil,
        postCapUtil,
        missingHatchWarning: activeBom.missingWarnings[origN.id]
      };
    });
    const postVerified = postEval.verified && !hasInvalidRequiredMachine && postBalanceSolve.status !== "infeasible" && (lockConflicts.length === 0 || postEval.allMet);
    const allCurrentTargetsMet = unknownBuiltNodeIds.length === 0 && currentEval.verified && currentEval.allMet;
    const allPostTargetsMet = postVerified && postEval.allMet;
    const hasUnknownBuilt = unknownBuiltNodeIds.length > 0;
    let canConfirmOrder = true;
    let orderBlockReason;
    if (!postVerified) {
      canConfirmOrder = false;
      orderBlockReason = lockConflicts[0]?.reason || "\u6269\u5EFA\u540E\u6574\u7EBF\u590D\u7B97\u672A\u901A\u8FC7\uFF08\u5B58\u5728\u7EA6\u675F\u51B2\u7A81\u6216\u65E0\u6548\u8BBE\u5907\u914D\u7F6E\uFF09\uFF0C\u65E0\u6CD5\u76F4\u63A5\u751F\u6210\u786E\u5B9A\u8BA2\u5355";
    } else if (hasUnknownBuilt) {
      canConfirmOrder = false;
      orderBlockReason = `\u6709 ${unknownBuiltNodeIds.length} \u9053\u5DE5\u5E8F\u672A\u586B\u5199\u5DF2\u5EFA\u53F0\u6570\uFF08\u7A7A\u503C\u8868\u793A\u672A\u77E5\uFF0C\u4F30\u7B97\u65B0\u589E ${estimatedAddedMin}~${estimatedAddedMax} \u53F0\uFF09\uFF1B\u8BF7\u8865\u586B\u5DF2\u5EFA\u53F0\u6570\uFF08\u672A\u5EFA\u8BF7\u586B 0\uFF09\u540E\u518D\u751F\u6210\u786E\u5B9A\u8BA2\u5355`;
    } else if (activeBom.incremental.orderItemTypes === 0) {
      canConfirmOrder = false;
      orderBlockReason = "\u672C\u6B21\u6269\u4EA7\u65B0\u589E\u673A\u5668\u4E0E\u8865\u9020\u90E8\u4EF6\u5747\u4E3A 0\uFF0C\u4E0D\u751F\u6210\u7A7A\u8BA2\u5355";
    }
    return (operatingView, candidateFilter) => {
      const ranked = supportedCandidates.map((c) => ({ ...c }));
      const nodes = {};
      for (const [id, row] of Object.entries(nodeRows)) {
        const activeUtil = operatingView === "current_cap" ? row.currentCapUtil : operatingView === "post_cap" ? row.postCapUtil : row.targetRunUtil;
        nodes[id] = { ...row, activeUtil };
      }
      const positiveOrMet = (c) => c.meetsAllTargets || c.netGainPerSec > 1e-6 || candidateFilter === "low_power" && c.deltaOperatingEUt < -1;
      ranked.sort((a, b) => {
        const aUseful = positiveOrMet(a) ? 1 : 0;
        const bUseful = positiveOrMet(b) ? 1 : 0;
        if (bUseful !== aUseful) return bUseful - aUseful;
        if (candidateFilter === "fewer_machines") {
          if (a.meetsAllTargets !== b.meetsAllTargets) return a.meetsAllTargets ? -1 : 1;
          if (a.addedMachinesCount !== b.addedMachinesCount) {
            return a.addedMachinesCount - b.addedMachinesCount;
          }
          if (Math.abs(b.netGainPerSec - a.netGainPerSec) > 1e-6) {
            return b.netGainPerSec - a.netGainPerSec;
          }
          return a.operatingEUt - b.operatingEUt;
        }
        if (candidateFilter === "low_power") {
          if (a.meetsAllTargets !== b.meetsAllTargets) return a.meetsAllTargets ? -1 : 1;
          if (Math.abs(a.operatingEUt - b.operatingEUt) > 1) {
            return a.operatingEUt - b.operatingEUt;
          }
          if (Math.abs(a.peakEUt - b.peakEUt) > 1) {
            return a.peakEUt - b.peakEUt;
          }
          return a.addedMachinesCount - b.addedMachinesCount;
        }
        if (a.meetsAllTargets !== b.meetsAllTargets) return a.meetsAllTargets ? -1 : 1;
        const aNoRetrofit = a.kind === "full_balance" || a.kind === "add_machine" ? 1 : 0;
        const bNoRetrofit = b.kind === "full_balance" || b.kind === "add_machine" ? 1 : 0;
        if (a.meetsAllTargets && aNoRetrofit !== bNoRetrofit) return bNoRetrofit - aNoRetrofit;
        if (Math.abs(b.netGainPerSec - a.netGainPerSec) > 1e-6) {
          return b.netGainPerSec - a.netGainPerSec;
        }
        if (a.addedMachinesCount !== b.addedMachinesCount) {
          return a.addedMachinesCount - b.addedMachinesCount;
        }
        return a.operatingEUt - b.operatingEUt;
      });
      let recommendationBasis = "\u5019\u9009\u6BD4\u8F83\u9650\u5B9A\u5728\u5F53\u524D\u914D\u65B9\u8DEF\u7EBF\u5185\uFF08\u4E0D\u81EA\u52A8\u6539\u6362\u5DE5\u827A\u8DEF\u7EBF\uFF09\u3002";
      const topCand = ranked[0];
      if (blockedByExternalSupply && externalShortfalls.length > 0) {
        const sf = externalShortfalls[0];
        recommendationBasis = `\u53D7\u5916\u4F9B\u539F\u6599\u4E0A\u9650\u9650\u5236\uFF1A\u7F3A\u5C11\u300C${sf.name}\u300D\uFF08\u5F53\u524D\u4E0A\u9650 ${formatNumber(sf.currentCap)}\uFF0C\u8FBE\u6807\u9700 ${formatNumber(sf.requiredRate)}\uFF0C\u8FD8\u5DEE ${formatNumber(sf.shortfall)}\uFF09\uFF0C\u8BF7\u5148\u653E\u5BBD\u5916\u4F9B\u4E0A\u9650\uFF0C\u907F\u514D\u76F2\u76EE\u65B0\u589E\u65E0\u6548\u8BBE\u5907\u3002`;
      } else if (topCand && positiveOrMet(topCand)) {
        topCand.recommended = true;
        if (candidateFilter === "fewer_machines") {
          topCand.recommendationTag = "\u5C11\u5EFA\u673A\u5668\u63A8\u8350";
          recommendationBasis = `\u63A8\u8350\u4F9D\u636E [\u5C11\u5EFA\u673A\u5668\u4F18\u5148]\uFF1A\u300C${topCand.title}\u300D\u65B0\u589E\u4E3B\u673A +${topCand.addedMachinesCount} \u53F0${topCand.meetsAllTargets ? "\u5373\u53EF\u8FBE\u6807" : `\uFF08\u51C0\u589E +${formatNumber(topCand.netGainPerSec)}\uFF09`}\uFF0C\u6700\u5927\u9650\u5EA6\u8282\u7701\u573A\u5730\u4E0E\u591A\u65B9\u5757\u5916\u58F3\u3002`;
        } else if (candidateFilter === "low_power") {
          topCand.recommendationTag = "\u4F4E\u529F\u8017\u63A8\u8350";
          recommendationBasis = `\u63A8\u8350\u4F9D\u636E [\u4F4E\u529F\u8017\u4F18\u5148]\uFF1A\u300C${topCand.title}\u300D\u5728\u6709\u6548\u6269\u4EA7\u65B9\u6848\u4E2D\u8FD0\u884C\u529F\u8017\u6700\u4F4E\uFF08\u8FD0\u884C ${formatNumber(topCand.operatingEUt)} EU/t\uFF0C\u5CF0\u503C ${formatNumber(topCand.peakEUt)} EU/t\uFF09\u3002`;
        } else {
          topCand.recommendationTag = "\u7EFC\u5408\u63A8\u8350";
          const seqHint = recommendedSequence.length > 1 ? `\uFF1B\u6309\u589E\u4EA7\u987A\u5E8F\u5EFA\u8BAE\u5148\u6539\u300C${recommendedSequence[0].stepNames.join("+")}\u300D\uFF08+${formatNumber(recommendedSequence[0].gainPerSec)}\uFF09\uFF0C\u518D\u6539\u300C${recommendedSequence[1].stepNames.join("+")}\u300D` : "";
          recommendationBasis = `\u63A8\u8350\u4F9D\u636E [\u7EFC\u5408\u8FBE\u6807\u4F18\u5148]\uFF1A\u300C${topCand.title}\u300D${topCand.meetsAllTargets ? "\u6574\u7EBF\u590D\u7B97\u5DF2\u8FBE\u6807" : `\u5355\u6B65\u51C0\u589E +${formatNumber(topCand.netGainPerSec)}`}\uFF08\u65B0\u589E +${topCand.addedMachinesCount} \u53F0\uFF09${seqHint}\u3002`;
        }
      }
      const allCandidates = [...ranked, ...unsupportedCandidates];
      const operatingConditionLabel = operatingView === "current_cap" ? "\u5DE5\u51B5\uFF1A\u73B0\u6709\u8BBE\u5907\u6700\u5927\u4EA7\u80FD\u8BD5\u7B97" : operatingView === "post_cap" ? "\u5DE5\u51B5\uFF1A\u6269\u4EA7\u540E\u6700\u5927\u4EA7\u80FD\u8BD5\u7B97" : "\u5DE5\u51B5\uFF1A\u6269\u4EA7\u540E\u6309\u76EE\u6807\u4EA7\u91CF\u7A33\u6001\u8FD0\u884C";
      const operatingConditionDetail = operatingView === "current_cap" ? "\u6309\u5F53\u524D\u5DF2\u5EFA\u53F0\u6570\u653E\u5F00\u6C42\u89E3\u6574\u7EBF\u7406\u8BBA\u4E0A\u9650\uFF0C\u6EE1\u8F7D 100% \u7684\u5DE5\u5E8F\u5373\u4E3A\u5F53\u524D\u74F6\u9888" : operatingView === "post_cap" ? "\u6309\u6269\u5EFA\u540E\u53F0\u6570\u6C42\u89E3\u6574\u7EBF\u65B0\u4E0A\u9650\uFF0C\u6807\u51FA\u8FBE\u6807\u540E\u7684\u4E0B\u4E00\u5904\u74F6\u9888\uFF08\u4E0D\u81EA\u52A8\u52A0\u5165\u672C\u6B21\u8BA2\u5355\uFF09" : "\u6309\u8BBE\u5B9A\u76EE\u6807\u51C0\u4EA7\u91CF\u7A33\u6001\u8FD0\u884C\uFF0C\u5C55\u793A\u6BCF\u9053\u5DE5\u5E8F\u5B9E\u9645\u8D1F\u8F7D\u4E0E\u5411\u4E0A\u53D6\u6574/\u5BCC\u4F59\u95F2\u7F6E\u4F59\u91CF";
      const postOpSolve = allPostTargetsMet ? postTargetRunSolve : postCapSolve;
      const previewSolvedNodes = operatingView === "current_cap" ? currentCapSolve.nodes : operatingView === "post_cap" ? postCapSolve.nodes : postTargetRunSolve.nodes;
      return {
        active: true,
        isPreview,
        pendingBuild,
        operatingView,
        operatingConditionLabel,
        operatingConditionDetail,
        hasAnyBuilt: machineNodes.length > unknownBuiltNodeIds.length,
        hasUnknownBuilt,
        unknownBuiltNodeIds,
        unknownActiveNodeIds,
        totalBuiltKnown,
        totalRequired,
        totalAdded,
        totalExpanded,
        estimatedAddedMin,
        estimatedAddedMax,
        targets: targetChecks,
        allCurrentTargetsMet,
        allPostTargetsMet,
        postVerified,
        canConfirmOrder,
        orderBlockReason,
        currentOperatingEUt: curOperatingEUt,
        currentPeakEUt: curPeakEUt,
        postOperatingEUt: postOpSolve.totalEUtConsumed,
        postPeakEUt: postCapSolve.peakEUt,
        nodes,
        trialRanking,
        comboTrials,
        recommendedSequence,
        externalShortfalls,
        blockedByExternalSupply,
        lockConflicts,
        focusNodeId,
        focusStepName,
        candidateFilter,
        selectedCandidateId: activeCand?.id ?? "full_balance",
        selectedCandidateTitle: activeCand?.title ?? "\u6574\u7EBF\u914D\u5E73\u6269\u4EA7",
        recommendationBasis,
        candidates: allCandidates,
        incrementalBom: activeBom.incremental,
        fullBom: activeBom.full,
        previewSolvedNodes
      };
    };
  }
  function buildSavedExpansionPlan(sourcePlan, dataset, draft, newName) {
    const analysis = computeExpansionAnalysis(sourcePlan, dataset, draft);
    const clone = JSON.parse(JSON.stringify(sourcePlan));
    const effectiveTargets = draft && draft.planId === sourcePlan.id ? mergeTargetsWithOutputOverrides(sourcePlan.targets ?? [], draft.targets) : sourcePlan.targets ?? [];
    const activeCand = analysis?.candidates.find((c) => c.id === analysis.selectedCandidateId);
    const patches = activeCand?.nodeConfigPatches ?? {};
    const explicitCounts = activeCand?.nodeExpandedCounts;
    const isCustomCounts = activeCand && activeCand.kind !== "full_balance" && explicitCounts != null;
    const nextNodes = clone.nodes.map((n) => {
      if (n.data.nodeType !== "machine") return n;
      const origBuilt = draft && draft.planId === sourcePlan.id && Object.prototype.hasOwnProperty.call(draft.builtOverrides, n.id) ? draft.builtOverrides[n.id] : n.data.builtCount ?? null;
      const baseCfg = n.data.installedBaseline ? applyBaselineToConfig(n.data, n.data.installedBaseline) : n.data;
      const patch = patches[n.id];
      const nextCfg = patch ? { ...baseCfg, ...patch } : { ...baseCfg };
      nextCfg.builtCount = origBuilt;
      nextCfg.installedBaseline = isConfigHardwareChanged(baseCfg, nextCfg) ? snapshotInstalledBaseline(baseCfg) : null;
      nextCfg.plannedCount = isCustomCounts ? explicitCounts[n.id] ?? null : null;
      return { ...n, data: nextCfg };
    });
    const targetSummary = effectiveTargets.filter((t) => t.mode === "output").slice(0, 1).map((t) => `${dataset.getResourceName(t.resourceKind, t.resourceId)} ${formatNumber(t.ratePerSec)}/s`).join("") || "\u6269\u5EFA\u65B9\u6848";
    const cleanTitle = newName && newName.trim().length > 0 ? newName.trim() : `${sourcePlan.name} \xB7 \u6269\u4EA7 (${targetSummary})`;
    return {
      ...clone,
      version: 3,
      solveMode: "balance",
      name: cleanTitle,
      updatedAt: Date.now(),
      targets: effectiveTargets,
      nodes: nextNodes,
      expansionMeta: {
        sourcePlanId: sourcePlan.id,
        sourcePlanName: sourcePlan.name,
        pendingBuild: true,
        confirmReuseRemoved: analysis?.incrementalBom.confirmReuseRemoved ?? false,
        selectedCandidateId: "saved_plan",
        selectedCandidateLabel: activeCand?.title ?? "\u6309\u76EE\u6807\u914D\u5E73\u6269\u5EFA"
      }
    };
  }
  function applyConfirmExpansionBuilt(plan, dataset) {
    const analysis = computeExpansionAnalysis(plan, dataset, null);
    if (analysis?.hasUnknownBuilt) throw new Error("\u8BF7\u5148\u8865\u586B\u5DF2\u5EFA\u53F0\u6570\uFF0C\u4E0D\u80FD\u628A\u4F30\u7B97\u53F0\u6570\u786E\u8BA4\u4E3A\u5DF2\u5EFA");
    if (!analysis || !analysis.postVerified) {
      throw new Error(analysis?.orderBlockReason || "\u6CA1\u6709\u53EF\u786E\u8BA4\u7684\u6269\u5EFA\u65B9\u6848");
    }
    const nextNodes = plan.nodes.map((n) => {
      if (n.data.nodeType !== "machine") return n;
      const row = analysis.nodes[n.id];
      return {
        ...n,
        data: {
          ...n.data,
          builtCount: row.expandedCount,
          plannedCount: null,
          installedBaseline: null
        }
      };
    });
    return {
      ...plan,
      version: 3,
      updatedAt: Date.now(),
      nodes: nextNodes,
      expansionMeta: plan.expansionMeta ? { ...plan.expansionMeta, pendingBuild: false, selectedCandidateId: void 0 } : null
    };
  }

  // core/engine/layout.ts
  var import_dagre = __toESM(require_dagre(), 1);
  function markFeedback(edges) {
    const graph = /* @__PURE__ */ new Map();
    return edges.map((e) => {
      if (e.data.resourceKind === "power") return e;
      const pending = [e.target], seen = /* @__PURE__ */ new Set();
      while (pending.length) {
        const id = pending.pop();
        if (seen.has(id)) continue;
        seen.add(id);
        if (id === e.source) break;
        for (const to of graph.get(id) ?? []) pending.push(to);
      }
      const isCycle = seen.has(e.source);
      if (!isCycle) {
        if (!graph.has(e.source)) graph.set(e.source, []);
        graph.get(e.source).push(e.target);
      }
      return isCycle === !!e.data.isCycle ? e : { ...e, data: { ...e.data, isCycle } };
    });
  }
  function autoLayoutPlan(nodes, edges, heights) {
    const g = new import_dagre.default.graphlib.Graph();
    g.setDefaultEdgeLabel(() => ({}));
    g.setGraph({
      rankdir: "LR",
      nodesep: 68,
      ranksep: 130,
      edgesep: 30,
      marginx: 40,
      marginy: 40
    });
    const layoutNodes = nodes.filter((n) => n.type !== "noteNode");
    const noteNodes = nodes.filter((n) => n.type === "noteNode");
    for (const n of layoutNodes) {
      const isCollapsedMachine = n.data.nodeType === "machine" && n.data.collapsed;
      g.setNode(n.id, {
        width: n.measured?.width || (n.type === "machineNode" ? 360 : 220),
        height: n.measured?.height || (n.type === "machineNode" ? isCollapsedMachine ? 92 : 220 : 100)
      });
    }
    const material = (e) => e.data.resourceKind + ":" + e.data.resourceId;
    const counts = /* @__PURE__ */ new Map();
    for (const e of edges) counts.set(material(e), (counts.get(material(e)) ?? 0) + 1);
    for (const e of edges) {
      if (e.data?.isCycle) continue;
      if (g.hasNode(e.source) && g.hasNode(e.target) && e.source !== e.target) {
        if (!heights) g.setEdge(e.source, e.target);
        else if ((counts.get(material(e)) ?? 0) <= 6)
          g.setEdge(e.source, e.target, { weight: Math.ceil(6 / counts.get(material(e))) });
      }
    }
    if (heights) {
      const isolated = new Set(layoutNodes.filter((n) => !g.nodeEdges(n.id)?.length).map((n) => n.id));
      for (const e of edges) {
        if (e.data.isCycle || e.source === e.target || !g.hasNode(e.source) || !g.hasNode(e.target)) continue;
        if (!isolated.has(e.source) && !isolated.has(e.target)) continue;
        g.setEdge(e.source, e.target, { weight: 1 });
        isolated.delete(e.source);
        isolated.delete(e.target);
      }
    }
    import_dagre.default.layout(g);
    if (heights && layoutNodes.length) {
      const ranks = /* @__PURE__ */ new Map();
      for (const n of layoutNodes) {
        const x2 = g.node(n.id).x;
        if (!ranks.has(x2)) ranks.set(x2, []);
        ranks.get(x2).push(n);
      }
      const cols = Array.from(ranks.keys()).sort((a, b) => a - b).map((x2) => ranks.get(x2));
      for (const col of cols) col.sort((a, b) => g.node(a.id).y - g.node(b.id).y);
      const rank = /* @__PURE__ */ new Map(), order = /* @__PURE__ */ new Map();
      const neighbors = /* @__PURE__ */ new Map();
      const channels = cols.map(() => /* @__PURE__ */ new Set());
      const touch = (a, b, weight) => {
        if (!neighbors.has(a)) neighbors.set(a, []);
        neighbors.get(a).push([b, weight]);
      };
      cols.forEach((col, i) => col.forEach((n, j) => {
        rank.set(n.id, i);
        order.set(n.id, (j + 0.5) / col.length);
      }));
      for (const e of edges) {
        const a = rank.get(e.source), b = rank.get(e.target);
        if (a == null || b == null) continue;
        const k = material(e), weight = 1 / counts.get(k);
        touch(e.source, e.target, weight);
        touch(e.target, e.source, weight);
        for (let i = Math.min(a, b); i <= Math.max(a, b); i++) channels[i].add(k);
      }
      for (let pass = 0; pass < 4; pass++) {
        const forward = pass % 2 === 0;
        for (const col of forward ? cols : [...cols].reverse()) {
          const score = /* @__PURE__ */ new Map();
          for (const n of col) {
            let total = order.get(n.id) * 0.2, mass = 0.2;
            for (const [id, weight] of neighbors.get(n.id) ?? []) {
              if (forward ? rank.get(id) >= rank.get(n.id) : rank.get(id) <= rank.get(n.id)) continue;
              total += order.get(id) * weight;
              mass += weight;
            }
            score.set(n.id, total / mass);
          }
          col.sort((a, b) => score.get(a.id) - score.get(b.id));
          col.forEach((n, j) => order.set(n.id, (j + 0.5) / col.length));
        }
      }
      const height = (n) => Math.max(68, heights[n.id] || Math.max(240, n.measured?.height ?? 0));
      const rows = Math.max(...cols.map((c) => c.length));
      const rowHeight = new Array(rows).fill(0);
      const row = (j, count) => Math.floor((j + 0.5) * rows / count);
      for (const col of cols) col.forEach((n, j) => {
        const k = row(j, col.length);
        rowHeight[k] = Math.max(rowHeight[k], height(n));
      });
      let x = 80, y = 80;
      const tops = rowHeight.map((h) => {
        const top = y;
        y += h + Math.min(180, 88 + 4 * cols.length);
        return top;
      });
      const positions = /* @__PURE__ */ new Map();
      cols.forEach((col, i) => {
        col.forEach((n, j) => positions.set(n.id, { x, y: tops[row(j, col.length)] }));
        x += 342 + Math.min(330, 148 + channels[i].size * 6);
      });
      let offset = 0;
      const tallest = Math.max(...rowHeight);
      for (const note of [...noteNodes].sort((a, b) => a.position.y - b.position.y)) {
        for (const pos of positions.values()) {
          if (Math.abs(pos.x - note.position.x) < 380 && pos.y + offset < note.position.y + 160 && pos.y + offset + tallest + 32 > note.position.y) {
            offset = note.position.y + 168;
            break;
          }
        }
      }
      return nodes.map((n) => {
        const pos = positions.get(n.id);
        return pos ? { ...n, position: { x: pos.x, y: pos.y + offset } } : n;
      });
    }
    const repositioned = layoutNodes.map((n) => {
      const pos = g.node(n.id);
      if (!pos) return n;
      const w = pos.width;
      const h = pos.height;
      return {
        ...n,
        position: {
          x: Math.round(pos.x - w / 2),
          y: Math.round(pos.y - h / 2)
        }
      };
    });
    return [...repositioned, ...noteNodes];
  }

  // core/store/validation.ts
  function check(test, msg) {
    if (!test) throw Error(msg);
  }
  var text = (v) => typeof v === "string" && v.length > 0;
  var int = (v, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && v >= min && v <= max;
  var rate = (v) => Number.isFinite(v) && v >= 0;
  var resource = (k) => typeof k === "string" && /^(item|fluid):.+/.test(k);
  function validatePlan(p, ds, legacy = false) {
    check(
      p && text(p.id) && text(p.name) && Array.isArray(p.nodes) && Array.isArray(p.edges),
      "\u65B9\u6848\u540D\u79F0\u3001\u8282\u70B9\u6216\u8FDE\u7EBF\u683C\u5F0F\u65E0\u6548"
    );
    check(p.version == null || [1, 2, 3].includes(p.version), "\u4E0D\u652F\u6301\u7684\u65B9\u6848\u7248\u672C");
    check(p.description == null || typeof p.description === "string", "\u65B9\u6848\u63CF\u8FF0\u683C\u5F0F\u65E0\u6548");
    check(
      int(p.maxTier ?? 14, 0, 14) && (p.strictEdges == null || typeof p.strictEdges === "boolean") && (p.solveMode == null || ["balance", "capacity"].includes(p.solveMode)),
      "\u79D1\u6280\u9636\u6BB5\u6216\u914D\u5E73\u6A21\u5F0F\u9519\u8BEF"
    );
    check(
      !p.supply || typeof p.supply === "object" && Object.entries(p.supply).every(
        ([k, v]) => resource(k) && ["internal", "auto", "external"].includes(v)
      ),
      "\u4F9B\u6599\u6A21\u5F0F\u9519\u8BEF"
    );
    const ids2 = /* @__PURE__ */ new Set(), ports = /* @__PURE__ */ new Set();
    const port = (id, side, k) => ports.add(id + "\0" + side + "\0" + k);
    for (const n of p.nodes) {
      const d = n?.data;
      check(
        d && text(n.id) && !ids2.has(n.id) && n.type === d.nodeType + "Node" && Number.isFinite(n.position?.x) && Number.isFinite(n.position?.y),
        "\u8282\u70B9\u7F3A\u5931\u3001\u91CD\u590D\u6216\u4F4D\u7F6E\u65E0\u6548"
      );
      ids2.add(n.id);
      if (d.nodeType === "machine") {
        const r = ds.recipesById.get(d.recipeId);
        if (d.machineId === "minecraft:furnace" && r) {
          if (r.t === "minecraft:blasting") d.machineId = "minecraft:blast_furnace";
          if (r.t === "minecraft:smoking") d.machineId = "minecraft:smoker";
          if (r.t === "minecraft:campfire_cooking") d.machineId = "minecraft:campfire";
        }
        const m = ds.machinesById.get(d.machineId);
        check(r && m && m.types.includes(r.t), "\u673A\u578B\u6216\u914D\u65B9\u4E0D\u5339\u914D " + d.recipeId);
        check(
          d.customLabel == null || typeof d.customLabel === "string",
          "\u673A\u5668\u6807\u7B7E\u65E0\u6548"
        );
        check(
          d.collapsed == null || typeof d.collapsed === "boolean",
          "\u673A\u5668\u6298\u53E0\u72B6\u6001\u65E0\u6548"
        );
        if (legacy && fixedTier(m)) {
          d.voltageTier = m.tier;
          d.amps = nativeAmps(m);
          d.parallelLimit = 1;
        }
        if (legacy) {
          d.ocModeOverride = "auto";
          d.subtickEnabled = true;
        }
        check(
          int(d.voltageTier, 0, 14) && int(d.coilIndex, 0, GTL_COILS.length - 1) && int(d.coilCount ?? 0, 0, 65536) && int(d.amps, 1, MAX_VALID_AMPS) && int(d.availableCrafts ?? 0, 0, 2147483647) && int(d.parallelLimit, 1, 2147483647) && (d.pinnedCount == null || rate(d.pinnedCount)) && (d.builtCount == null || rate(d.builtCount)) && (d.plannedCount == null || rate(d.plannedCount)) && int(d.hatchCount ?? 1, 1, 2) && (d.energyHatchId == null || typeof d.energyHatchId === "string") && int(d.energyHatchCount ?? 0, 0, Math.max(2, structures[m.id]?.[0] || 0)) && (d.laserHatchId == null || typeof d.laserHatchId === "string") && int(d.laserHatchCount ?? 0, 0, Math.max(1, structures[m.id]?.[1] || 0)) && (d.maintenanceHatchId == null || typeof d.maintenanceHatchId === "string") && int(d.maintenanceHatchCount ?? 0, 0, 1) && (d.maintenanceDurationMultiplier == null || typeof d.maintenanceDurationMultiplier === "number" && Number.isFinite(d.maintenanceDurationMultiplier) && d.maintenanceDurationMultiplier >= 0.01 && d.maintenanceDurationMultiplier <= 15) && int(d.fusionHatches ?? 16, 1, 16) && int(d.labUpgrade ?? 0, 0, 3) && (d.pcbSwarm == null || ["gold", "vibranium"].includes(d.pcbSwarm)) && int(d.swarmCount ?? 1, 1, 64) && int(d.availableCwu ?? 1, 1) && int(d.steamOC ?? -1, -1, 4) && int(d.elevatorTier ?? 8, 8, 14) && int(d.moduleTier ?? 1, 1, 7) && int(d.robotCount ?? 0, 0, 64) && int(d.batchSize ?? 1, 1) && int(d.minimumTicks ?? 20, 10, 200) && int(d.extraThreads ?? 0, 0, 2147483519) && int(d.astralArrays ?? 0, 0, 185) && int(d.astralArrayCount ?? 0, 0, 42432) && [d.heatCapacitor, d.oxygenBoost, d.allowEstimate].every(
            (v) => v == null || typeof v === "boolean"
          ) && int(d.rotorPower ?? 1, 1) && int(d.rotorEfficiency ?? 1, 1),
          "\u673A\u5668\u53C2\u6570\u4E0D\u5408\u6CD5"
        );
        const hc = getHatchCatalog(ds.catalog);
        for (const cat of ["energy", "laser"]) {
          const capMax = Math.max(cat === "energy" ? 2 : 1, structures[m.id]?.[cat === "energy" ? 0 : 1] || 0);
          const slots = cat === "energy" ? d.energyHatches : d.laserHatches;
          if (slots != null) {
            check(Array.isArray(slots), "\u4ED3\u5BA4\u5217\u8868\u65E0\u6548");
            let sum = 0;
            for (const s of slots) {
              check(s && typeof s.id === "string" && int(s.count, 1, capMax) && hc.byId.get(s.id)?.category === cat, "\u4ED3\u5BA4\u5217\u8868\u9879\u65E0\u6548");
              sum += s.count;
            }
            check(sum <= capMax, "\u4ED3\u5BA4\u6570\u91CF\u8D85\u51FA\u4E0A\u9650");
          }
          const src = cat === "energy" ? d.energyLinked : d.laserLinked;
          if (src != null)
            check(!fixedTier(m) && int(src.count, 1, capMax) && hc.byId.get(src.id)?.category === cat, "\u540C\u6B65\u4ED3\u5BA4\u65E0\u6548");
          const lslots = cat === "energy" ? d.energyLinkedHatches : d.laserLinkedHatches;
          if (lslots != null) {
            check(!fixedTier(m) && Array.isArray(lslots), "\u540C\u6B65\u4ED3\u5BA4\u5217\u8868\u65E0\u6548");
            let sum = 0;
            for (const s of lslots) {
              check(s && typeof s.id === "string" && int(s.count, 1, capMax) && hc.byId.get(s.id)?.category === cat, "\u540C\u6B65\u4ED3\u5BA4\u5217\u8868\u9879\u65E0\u6548");
              sum += s.count;
            }
            check(sum <= capMax, "\u540C\u6B65\u4ED3\u5BA4\u6570\u91CF\u8D85\u51FA\u4E0A\u9650");
          }
        }
        const supply = linkedPower(d);
        if (supply) check(d.amps === supply.amps && d.voltageTier === supply.tier && d.hatchCount === supply.count, "\u540C\u6B65\u4F9B\u7535\u53C2\u6570\u4E0D\u5339\u914D");
        if (d.installedBaseline != null) {
          const ib = d.installedBaseline;
          check(
            typeof ib === "object" && text(ib.machineId) && int(ib.voltageTier, 0, 14) && int(ib.amps, 1, MAX_VALID_AMPS) && int(ib.parallelLimit, 1, 2147483647) && int(ib.coilIndex, 0, GTL_COILS.length - 1) && int(ib.coilCount ?? 0, 0, 65536) && (ib.energyHatchId == null || typeof ib.energyHatchId === "string") && int(ib.energyHatchCount ?? 0, 0, 32) && (ib.laserHatchId == null || typeof ib.laserHatchId === "string") && int(ib.laserHatchCount ?? 0, 0, 32) && (ib.maintenanceHatchId == null || typeof ib.maintenanceHatchId === "string") && int(ib.maintenanceHatchCount ?? 0, 0, 1) && (ib.maintenanceDurationMultiplier == null || typeof ib.maintenanceDurationMultiplier === "number" && Number.isFinite(ib.maintenanceDurationMultiplier) && ib.maintenanceDurationMultiplier >= 0.01 && ib.maintenanceDurationMultiplier <= 15),
            "\u5DF2\u88C5\u57FA\u7EBF\u914D\u7F6E\u4E0D\u5408\u6CD5"
          );
        }
        for (const [index, id] of Object.entries(d.inputChoices ?? {}))
          check(r.ii?.[Number(index)]?.alts?.includes(id), "\u65E0\u6548\u7684\u66FF\u4EE3\u6750\u6599");
        const actual = resolveInputs(r, d);
        for (const [side, kind, ings] of [
          ["in", "item", actual.ii],
          ["in", "fluid", r.fi],
          ["out", "item", r.io],
          ["out", "fluid", r.fo]
        ])
          for (const ing of ings ?? []) if (ing.ch !== 0) port(n.id, side, kind + ":" + ing.id);
        if (m.id.includes("antientropy")) port(n.id, "in", "item:kubejs:dust_cryotheum");
        if (m.id.includes("space_infinity_integrated"))
          port(n.id, "in", "fluid:gtceu:stellar_energy_rocket_fuel");
        if (m.ocProfile === "steam") port(n.id, "in", "fluid:gtceu:steam");
        if (m.id.endsWith("_combustion_engine"))
          for (const k of ["lubricant", "oxygen", "liquid_oxygen"]) port(n.id, "in", "fluid:gtceu:" + k);
        port(n.id, r.eup && !r.eu ? "out" : "in", "power");
      } else if (d.nodeType === "utility") {
        check(
          ["source", "generator", "target", "sink"].includes(d.utilityKind) && ["power", "item", "fluid"].includes(d.resourceKind) && text(d.resourceId) && rate(d.ratePerSec) && d.utilityKind === "generator" === (d.resourceKind === "power"),
          "\u975E\u914D\u65B9\u8282\u70B9\u65E0\u6548"
        );
        port(
          n.id,
          ["generator", "source"].includes(d.utilityKind) ? "out" : "in",
          d.resourceKind === "power" ? "power" : d.resourceKind + ":" + d.resourceId
        );
      } else
        check(
          d.nodeType === "note" && typeof d.body === "string" && typeof d.title === "string" && ["amber", "cyan", "emerald", "rose", "violet"].includes(d.color),
          "\u4FBF\u7B7E\u683C\u5F0F\u65E0\u6548"
        );
    }
    for (const e of p.edges) {
      check(e?.data && text(e.id) && !ids2.has(e.id) && e.source !== e.target, "\u8FDE\u7EBF\u683C\u5F0F\u65E0\u6548");
      ids2.add(e.id);
      const k = e.data.resourceKind === "power" ? "power" : e.data.resourceKind + ":" + e.data.resourceId;
      for (const [id, side, h] of [
        [e.source, "out", e.sourceHandle],
        [e.target, "in", e.targetHandle]
      ])
        check(
          ports.has(id + "\0" + side + "\0" + k) && (!h || h === side + ":" + k),
          "\u8FDE\u7EBF\u7AEF\u53E3\u6216\u7269\u6599\u4E0D\u5339\u914D " + k
        );
      e.sourceHandle = "out:" + k;
      e.targetHandle = "in:" + k;
    }
    p.targets ??= [];
    check(
      Array.isArray(p.targets) && p.targets.every(
        (t) => resource(t.key) && t.key === t.resourceKind + ":" + t.resourceId && rate(t.ratePerSec) && ["output", "input"].includes(t.mode)
      ),
      "\u76EE\u6807\u683C\u5F0F\u65E0\u6548"
    );
    check(
      !p.voidedResources || Array.isArray(p.voidedResources) && p.voidedResources.every(resource),
      "\u9500\u6BC1\u5217\u8868\u9519\u8BEF"
    );
    check(
      p.expansionMeta == null || typeof p.expansionMeta === "object" && (p.expansionMeta.sourcePlanId == null || typeof p.expansionMeta.sourcePlanId === "string") && (p.expansionMeta.sourcePlanName == null || typeof p.expansionMeta.sourcePlanName === "string") && (p.expansionMeta.pendingBuild == null || typeof p.expansionMeta.pendingBuild === "boolean") && (p.expansionMeta.confirmReuseRemoved == null || typeof p.expansionMeta.confirmReuseRemoved === "boolean") && (p.expansionMeta.selectedCandidateId == null || typeof p.expansionMeta.selectedCandidateId === "string") && (p.expansionMeta.selectedCandidateLabel == null || typeof p.expansionMeta.selectedCandidateLabel === "string"),
      "\u6269\u4EA7\u5143\u6570\u636E\u65E0\u6548"
    );
    p.edges = markFeedback(p.edges);
    p.version = 3;
    return p;
  }

  // core/host.ts
  function create(factory) {
    let state;
    const setState = (patch) => {
      state = { ...state, ...typeof patch === "function" ? patch(state) : patch };
    };
    const getState = () => state;
    state = factory(setState, getState);
    return { setState, getState };
  }
  function applyNodeChanges(changes, nodes) {
    return changes.reduce((rows, c) => c.type === "remove" ? rows.filter((n) => n.id !== c.id) : rows.map((n) => n.id === c.id && c.position ? { ...n, position: c.position } : n), nodes);
  }
  var applyEdgeChanges = applyNodeChanges;

  // core/engine/dataset.ts
  var normalize = (s) => {
    for (let i = 0; i < s.length; i++) {
      if (s.charCodeAt(i) > 127) return s.normalize("NFKC").toLowerCase();
    }
    return s.toLowerCase();
  };
  var GtlDataset = class {
    catalog;
    recipes;
    recipesById;
    machinesById;
    machinesByRecipeType;
    recipesByOutput;
    recipesByInput;
    recipesByType;
    _searchableEntries = null;
    constructor(catalog, recipes) {
      this.catalog = catalog;
      indexIngredients(catalog, recipes);
      this.recipes = recipes;
      this.recipesById = /* @__PURE__ */ new Map();
      this.machinesById = /* @__PURE__ */ new Map();
      this.machinesByRecipeType = /* @__PURE__ */ new Map();
      this.recipesByOutput = /* @__PURE__ */ new Map();
      this.recipesByInput = /* @__PURE__ */ new Map();
      this.recipesByType = /* @__PURE__ */ new Map();
      const CONVERSION_MACHINES = /* @__PURE__ */ new Set([
        "gtladditions:subatomic_transmutatioon_core",
        "gtceu:large_block_conversion_room",
        "gtceu:block_conversion_room"
      ]);
      const rawMachines = catalog.machines;
      for (let i = 0; i < rawMachines.length; i++) {
        const machine = machineRules(rawMachines[i]);
        const baseM = machine.types.includes("gtceu:electric_furnace") && !machine.types.includes("minecraft:smelting") ? { ...machine, types: [...machine.types, "minecraft:smelting"] } : machine;
        const m = CONVERSION_MACHINES.has(baseM.id) && !baseM.types.includes("gtceu:em_resonance_conversion_field") ? { ...baseM, types: [...baseM.types, "gtceu:em_resonance_conversion_field"] } : baseM;
        this.machinesById.set(m.id, m);
        const types = m.types;
        for (let j = 0; j < types.length; j++) {
          const rt = types[j];
          let list = this.machinesByRecipeType.get(rt);
          if (!list) {
            list = [];
            this.machinesByRecipeType.set(rt, list);
          }
          list.push(m);
        }
      }
      for (const list of this.machinesByRecipeType.values()) {
        list.sort((a, b) => {
          if (a.multi !== b.multi) return a.multi ? -1 : 1;
          if (a.tier !== b.tier) return a.tier - b.tier;
          return a.n < b.n ? -1 : a.n > b.n ? 1 : 0;
        });
      }
      const pushUnique = (map, key2, r) => {
        let arr = map.get(key2);
        if (!arr) {
          map.set(key2, [r]);
        } else if (arr[arr.length - 1] !== r) {
          arr.push(r);
        }
      };
      for (let idx = 0; idx < recipes.length; idx++) {
        const r = recipes[idx];
        this.recipesById.set(r.id, r);
        let typeArr = this.recipesByType.get(r.t);
        if (!typeArr) {
          this.recipesByType.set(r.t, [r]);
        } else {
          typeArr.push(r);
        }
        const io = r.io;
        if (io) {
          for (let j = 0; j < io.length; j++) pushUnique(this.recipesByOutput, "item:" + io[j].id, r);
        }
        const fo = r.fo;
        if (fo) {
          for (let j = 0; j < fo.length; j++) pushUnique(this.recipesByOutput, "fluid:" + fo[j].id, r);
        }
        const ii = r.ii;
        if (ii) {
          for (let j = 0; j < ii.length; j++) {
            const inp = ii[j];
            pushUnique(this.recipesByInput, "item:" + inp.id, r);
            const alts = inp.alts;
            if (alts) {
              for (let k = 0; k < alts.length; k++) pushUnique(this.recipesByInput, "item:" + alts[k], r);
            }
          }
        }
        const fi = r.fi;
        if (fi) {
          for (let j = 0; j < fi.length; j++) pushUnique(this.recipesByInput, "fluid:" + fi[j].id, r);
        }
      }
    }
    get searchableEntries() {
      if (this._searchableEntries) return this._searchableEntries;
      const entries = [];
      const items = this.catalog.items;
      for (const id in items) {
        const item = items[id];
        const k = "item:" + id;
        const rCnt = this.recipesByOutput.get(k)?.length ?? 0;
        const uCnt = this.recipesByInput.get(k)?.length ?? 0;
        if (rCnt === 0 && uCnt === 0) continue;
        const name = item.n || id;
        const normName = normalize(name);
        const colon = id.indexOf(":");
        const formula = item.f;
        entries.push({
          kind: "item",
          id,
          mod: colon > 0 ? id.slice(0, colon) : "",
          name,
          normName,
          formula,
          color: item.c,
          searchBlob: formula ? normName + " " + id.toLowerCase() + " " + normalize(formula) : normName + " " + id.toLowerCase(),
          recipeCount: rCnt,
          usageCount: uCnt
        });
      }
      const fluids = this.catalog.fluids;
      for (const id in fluids) {
        const fl = fluids[id];
        const k = "fluid:" + id;
        const rCnt = this.recipesByOutput.get(k)?.length ?? 0;
        const uCnt = this.recipesByInput.get(k)?.length ?? 0;
        if (rCnt === 0 && uCnt === 0) continue;
        const name = fl.n || id;
        const normName = normalize(name);
        const colon = id.indexOf(":");
        const formula = fl.f;
        entries.push({
          kind: "fluid",
          id,
          mod: colon > 0 ? id.slice(0, colon) : "",
          name,
          normName,
          formula,
          color: fl.c,
          searchBlob: formula ? normName + " " + id.toLowerCase() + " " + normalize(formula) : normName + " " + id.toLowerCase(),
          recipeCount: rCnt,
          usageCount: uCnt
        });
      }
      entries.sort((a, b) => b.recipeCount + b.usageCount - (a.recipeCount + a.usageCount));
      this._searchableEntries = entries;
      return entries;
    }
    getItem(id) {
      return this.catalog.items[id];
    }
    getFluid(id) {
      return this.catalog.fluids[id];
    }
    getResourceName(kind, id) {
      if (kind === "power") return "\u7535\u529B (EU/t)";
      if (kind === "fluid") return this.catalog.fluids[id]?.n ?? id.split(":").pop() ?? id;
      return this.catalog.items[id]?.n ?? id.split(":").pop() ?? id;
    }
    getResourceFormula(kind, id) {
      if (kind === "fluid") return this.catalog.fluids[id]?.f;
      if (kind === "item") return this.catalog.items[id]?.f;
      return void 0;
    }
    getRecipeType(id) {
      return this.catalog.recipeTypes[id];
    }
    getRecipeTypeName(id) {
      if (id === "minecraft:crafting") return "\u5DE5\u4F5C\u53F0\u5408\u6210";
      if (id === "minecraft:smelting") return "\u7194\u7089\u70E7\u70BC";
      return this.catalog.recipeTypes[id]?.n ?? id.split(":").pop() ?? id;
    }
    getMachinesForRecipeType(recipeTypeId) {
      return this.machinesByRecipeType.get(recipeTypeId) ?? [];
    }
    candidates(r, maxTier = 14) {
      const power = r.eu ?? r.eup ?? 0;
      const rt = Number(r.data?.euTier ?? getTierForVoltage(power));
      const maxV = getTierVoltage(maxTier);
      const baseList = this.getMachinesForRecipeType(r.t).filter((m) => {
        if (retired(m) || m.tier > maxTier || rt > maxTier) return false;
        if (m.ocProfile === "steam") return rt <= (m.multi ? 2 : 1);
        if (fixedTier(m)) {
          if (m.tier < rt) return false;
          if (!fusion(m) && m.ocProfile !== "crafting" && power > getTierVoltage(m.tier) * nativeAmps(m))
            return false;
        }
        if (fusion(m) && 16e7 * 2 ** (m.tier - 6) < Number(r.data?.eu_to_start)) return false;
        if (nanoTier(m) && nanoTier(m) < Number(r.data?.nano_forge_tier)) return false;
        if (m.id === "gtladditions:subatomic_transmutatioon_core" && maxTier < 9) return false;
        if ((m.id === "gtceu:block_conversion_room" || m.id === "gtceu:large_block_conversion_room") && maxTier < 2)
          return false;
        return true;
      });
      const consumeEu = r.eu ?? 0;
      if (consumeEu <= 0) return baseList;
      const poweredList = baseList.filter((m) => {
        if (fixedTier(m) || !m.multi) return true;
        const maxAmps = laser(m) ? MAX_HATCH_AMPS : 64;
        return consumeEu <= maxV * maxAmps;
      });
      return poweredList.length > 0 ? poweredList : baseList;
    }
    getDefaultMachineForRecipe(r, maxTier = 14) {
      const list = this.candidates(r, maxTier);
      if (r.t === "minecraft:smelting") return list.find((m) => m.id === "minecraft:furnace") ?? list[0];
      const reqTemp = Number(r.data?.ebf_temp || 0);
      if (r.t === "gtceu:em_resonance_conversion_field") {
        return list.find((m) => m.id === "gtladditions:subatomic_transmutatioon_core") ?? list.find((m) => m.id === "gtceu:large_block_conversion_room") ?? list[0];
      }
      return list.find((m) => m.id === r.t && !(m.id === "gtceu:electric_blast_furnace" && reqTemp > 96200)) ?? list.find((m) => fusion(m) || nanoTier(m) > 0) ?? list.find((m) => !m.multi && m.ocProfile !== "steam") ?? list.find((m) => m.ocProfile === "gcym") ?? list.find((m) => m.ocProfile !== "steam") ?? list[0];
    }
    getRecipesProducing(kind, id) {
      return this.recipesByOutput.get(`${kind}:${id}`) ?? [];
    }
    getRecipesUsing(kind, id) {
      return this.recipesByInput.get(`${kind}:${id}`) ?? [];
    }
    applyLiveTags(tagMap) {
      const added = applyWorldTags(this.catalog, this.recipes, this.recipesByInput, tagMap);
      if (added > 0) {
        this._searchableEntries = null;
        this.lastSearch = void 0;
      }
      return added;
    }
    // A dataset is immutable. Keep only the last query, so switching kinds or
    // paging never rescans the catalog or retains a history of user searches.
    lastSearch;
    searchResources(query, filterKind = "all", limit = 180) {
      return this.searchPage(query, filterKind, 0, limit).rows;
    }
    searchPage(query, kind, page, size) {
      const raw = normalize(query.trim());
      if (this.lastSearch?.raw !== raw) {
        const all = this.matchResources(raw);
        const item = [], fluid = [];
        for (const entry of all) (entry.kind === "item" ? item : fluid).push(entry);
        this.lastSearch = { raw, all, item, fluid };
      }
      const matches = this.lastSearch[kind];
      size = Math.max(1, Math.trunc(size) || 1);
      const last = Math.max(0, Math.ceil(matches.length / size) - 1);
      page = Math.min(last, Math.max(0, Math.trunc(page) || 0));
      return { total: matches.length, page, rows: matches.slice(page * size, (page + 1) * size) };
    }
    matchResources(raw) {
      if (!raw) return this.searchableEntries;
      const exactMode = raw.startsWith("=") && raw.length > 1;
      const cleaned = exactMode ? raw.slice(1).trim() : raw;
      const tokens = cleaned ? cleaned.split(/\s+/).filter(Boolean) : [];
      const exact = [], prefix = [], other = [];
      for (const entry of this.searchableEntries) {
        if (exactMode) {
          if (entry.normName !== cleaned && entry.id.toLowerCase() !== cleaned) continue;
        } else if (tokens.length > 0) {
          let match = true;
          for (const tok of tokens) {
            if (tok.startsWith("@") && tok.length > 1) {
              if (!entry.mod.includes(tok.slice(1))) {
                match = false;
                break;
              }
              continue;
            }
            if (!entry.searchBlob.includes(tok) && !(tok === "ptfe" && entry.id.includes("polytetrafluoroethylene"))) {
              match = false;
              break;
            }
          }
          if (!match) continue;
        }
        if (exactMode || entry.normName === cleaned) exact.push(entry);
        else if (entry.normName.startsWith(cleaned)) prefix.push(entry);
        else other.push(entry);
      }
      return exact.concat(prefix, other);
    }
  };
  async function loadGtlDataset() {
    const [catRes, recRes] = await Promise.all([
      fetch("/data/gtl-catalog.json"),
      fetch("/data/gtl-recipes.json")
    ]);
    if (!catRes.ok || !recRes.ok) {
      throw new Error(`\u52A0\u8F7D GTL 1.4.5.5 \u6570\u636E\u96C6\u5931\u8D25 (HTTP ${catRes.status}/${recRes.status})`);
    }
    const catalog = await catRes.json();
    const recipes = await recRes.json();
    return new GtlDataset(catalog, recipes);
  }

  // core/store/plannerStore.ts
  var STORAGE_KEY = "gtl_planner_plans_v2";
  var ACTIVE_PLAN_KEY = "gtl_planner_active_v2";
  var EMPTY_SOLVE = {
    status: "empty",
    solveMode: "balance",
    basis: {
      kind: "preview",
      label: "\u65E0\u76EE\u6807\u9884\u89C8",
      detail: "\u753B\u5E03\u6682\u65E0\u5DE5\u5E8F",
      targetKeys: [],
      targets: [],
      pinnedNodeIds: [],
      cappedNodeIds: []
    },
    nodes: {},
    edges: {},
    resources: [],
    netInputs: [],
    netOutputs: [],
    peakEUt: 0,
    totalEUtConsumed: 0,
    totalEUtGenerated: 0,
    netEUt: 0,
    totalCwu: 0,
    totalMachineCount: 0,
    warnings: []
  };
  var idCounter = 1;
  function uid(prefix) {
    idCounter += 1;
    return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}`;
  }
  var CURRENT = "gtl_planner_snapshot_v3";
  var BACKUP = CURRENT + "_previous";
  var lastGood;
  function persistPlans(plans, activeId) {
    try {
      const next = JSON.stringify({ plans, activeId });
      if (lastGood) localStorage.setItem(BACKUP, lastGood);
      localStorage.setItem(CURRENT, next);
      lastGood = next;
      usePlannerStore.setState({ storageNotice: void 0 });
      return true;
    } catch {
      usePlannerStore.setState({
        storageNotice: "\u5B58\u50A8\u7A7A\u95F4\u4E0D\u8DB3\u6216\u4E0D\u53EF\u7528\uFF0C\u4FEE\u6539\u672A\u4FDD\u5B58\uFF0C\u8BF7\u7ACB\u5373\u4ECE\u89C4\u5212\u5E93\u5BFC\u51FA JSON\u3002"
      });
      return false;
    }
  }
  function solveForPlan(plan, dataset) {
    if (!plan || !dataset) return EMPTY_SOLVE;
    return solveProductionPlan(plan, {
      recipesById: dataset.recipesById,
      machinesById: dataset.machinesById,
      getResourceName: (kind, id) => dataset.getResourceName(kind, id)
    });
  }
  function defaultCoilIndexForRecipe(recipe, machineId) {
    if (machineId === "gtceu:dimensionally_transcendent_plasma_forge" && recipe.t === "gtceu:stellar_forge") {
      return 16;
    }
    if (machineId === "gtladditions:subatomic_transmutatioon_core") {
      return 9;
    }
    const reqTemp = typeof recipe.data?.ebf_temp === "number" ? recipe.data.ebf_temp : 0;
    if (reqTemp <= 0) return 0;
    const idx = GTL_COILS.findIndex((c) => c.temperature >= reqTemp);
    return idx >= 0 ? idx : GTL_COILS.reduce((a, b) => a.temperature > b.temperature ? a : b).index;
  }
  function buildMachineConfig(dataset, recipe, machineIdOverride, maxTier = 14) {
    const machine = (machineIdOverride ? dataset.machinesById.get(machineIdOverride) : void 0) ?? dataset.getDefaultMachineForRecipe(recipe, maxTier);
    if (!machine) throw Error("\u6CA1\u6709\u53EF\u7528\u673A\u578B");
    const power = recipe.eu || recipe.eup || 0;
    const neededPower = power;
    const rt = getTierForVoltage(neededPower);
    const minMachineTier = machine.id === "gtladditions:subatomic_transmutatioon_core" ? 9 : machine.id === "gtceu:block_conversion_room" || machine.id === "gtceu:large_block_conversion_room" ? 2 : machine.tier;
    const voltageTier = fixedTier(machine) ? machine.tier : Math.min(maxTier, Math.max(minMachineTier, rt, 4, getTierForVoltage(baselinePower(machine))));
    const tierVolt = VOLTAGE_TIERS[voltageTier]?.voltage ?? 2147483648;
    const amps = fixedTier(machine) ? nativeAmps(machine) : AMP_PRESETS.find(
      (a) => a >= (multiOnlyLaser(machine) ? 256 : 4) && a * tierVolt >= neededPower && (a < 256 || laser(machine))
    ) ?? 4;
    return {
      nodeType: "machine",
      ...spaceModule(machine) ? {
        elevatorTier: Math.max(8, Math.min(14, Math.max(8, rt))),
        moduleTier: Math.max(1, Number(recipe.data?.SEPMTier ?? 1))
      } : { moduleTier: Number(recipe.data?.SEPMTier ?? 1) },
      recipeId: recipe.id,
      machineId: machine.id,
      voltageTier,
      amps,
      parallelLimit: machine.supportsParallelHatch ? Math.min(machine.defaultParallel, Math.max(1, 4 ** (maxTier - 2))) : 1,
      coilIndex: defaultCoilIndexForRecipe(recipe, machine.id),
      subtickEnabled: true,
      ocModeOverride: "auto",
      pinnedCount: null
    };
  }
  function autoWireNodes(dataset, nodes, existingEdges) {
    const edges = [...existingEdges];
    const edgeKeySet = new Set(
      edges.map((e) => `${e.source}|${e.target}|${e.data.resourceKind}|${e.data.resourceId}`)
    );
    const producers = [];
    const consumers = [];
    for (const n of nodes) {
      if (n.data.nodeType !== "machine") continue;
      const r = resolveInputs(dataset.recipesById.get(n.data.recipeId), n.data);
      if (!r) continue;
      for (const o of r.io ?? []) producers.push({ nodeId: n.id, kind: "item", id: o.id });
      for (const o of r.fo ?? []) producers.push({ nodeId: n.id, kind: "fluid", id: o.id });
      for (const i of r.ii ?? []) {
        if (i.ch === 0) continue;
        consumers.push({ nodeId: n.id, kind: "item", id: i.id });
      }
      for (const i of r.fi ?? []) {
        if (i.ch === 0) continue;
        consumers.push({ nodeId: n.id, kind: "fluid", id: i.id });
      }
    }
    for (const p of producers) {
      for (const c of consumers) {
        if (p.nodeId === c.nodeId) continue;
        if (p.kind !== c.kind || p.id !== c.id) continue;
        const key2 = `${p.nodeId}|${c.nodeId}|${p.kind}|${p.id}`;
        if (edgeKeySet.has(key2)) continue;
        edgeKeySet.add(key2);
        edges.push({
          id: uid("edge"),
          source: p.nodeId,
          sourceHandle: `out:${p.kind}:${p.id}`,
          target: c.nodeId,
          targetHandle: `in:${c.kind}:${c.id}`,
          data: {
            resourceKind: p.kind,
            resourceId: p.id
          }
        });
      }
    }
    return markFeedback(edges);
  }
  function buildRealSamplePlan(dataset, preset) {
    const byIdOrSearch = (preferredIds, fallback) => {
      for (const id of preferredIds) {
        const exact = dataset.recipesById.get(id);
        if (exact) return exact;
      }
      return fallback?.();
    };
    const nodes = [];
    const targets = [];
    let name = "\u65B0\u5EFA GTL \u4EA7\u7EBF";
    let description = "";
    const pushRecipe = (r, x, y, tierOverride, ampsOverride) => {
      if (!r) return null;
      const machineIds = {
        "gtceu:large_chemical_reactor": "gtceu:large_chemical_reactor",
        "gtceu:chemical_reactor": "gtceu:ev_chemical_reactor",
        "gtceu:electrolyzer": "gtceu:large_electrolyzer",
        "gtceu:centrifuge": "gtceu:large_centrifuge",
        "gtceu:mixer": "gtceu:large_mixer",
        "gtceu:cracker": "gtceu:cracker",
        "gtceu:pyrolyse_oven": "gtceu:pyrolyse_oven",
        "gtceu:distillation_tower": "gtceu:distillation_tower",
        "gtceu:qft": "gtceu:qft"
      };
      const cfg = buildMachineConfig(dataset, r, machineIds[r.t]);
      if (tierOverride !== void 0) cfg.voltageTier = Math.max(cfg.voltageTier, tierOverride);
      if (ampsOverride !== void 0) cfg.amps = ampsOverride;
      const id = uid("node");
      nodes.push({ id, type: "machineNode", position: { x, y }, data: cfg });
      return id;
    };
    if (preset === "ptfe") {
      name = "\u793A\u4F8B \xB7 \u805A\u56DB\u6C1F\u4E59\u70EF (PTFE) \u95ED\u73AF\u5316\u5DE5\u7EBF";
      description = "\u57FA\u4E8E GTL 1.4.5.5 \u771F\u5B9E\u914D\u65B9\uFF1A\u6C2F\u4EFF + \u6C22\u6C1F\u9178 \u2192 \u56DB\u6C1F\u4E59\u70EF \u2192 \u805A\u56DB\u6C1F\u4E59\u70EF\uFF0C\u5E26\u76D0\u9178\u7535\u89E3\u56DE\u6536\u6C2F\u6C14/\u6C22\u6C14\u95ED\u73AF\uFF01";
      const rChloroform = byIdOrSearch([
        "gtceu:large_chemical_reactor/chloroform",
        "gtceu:chemical_reactor/chloroform"
      ]);
      const rHf = byIdOrSearch(["gtceu:large_chemical_reactor/hydrofluoric_acid_from_elements"]);
      const rTfe = byIdOrSearch(["gtceu:large_chemical_reactor/tetrafluoroethylene_from_chloroform"]);
      const rPtfe = byIdOrSearch(["gtceu:chemical_reactor/ptfe_from_oxygen"]);
      const rHclElec = byIdOrSearch(["gtceu:electrolyzer/decomposition_electrolyzing_hydrochloric_acid"]);
      pushRecipe(rChloroform, 0, 0, 4);
      pushRecipe(rHf, 0, 270, 4);
      pushRecipe(rTfe, 430, 110, 4);
      pushRecipe(rPtfe, 860, 110, 4);
      pushRecipe(rHclElec, 430, 390, 4);
      nodes.push({
        id: uid("note"),
        type: "noteNode",
        position: { x: 860, y: -120 },
        data: {
          nodeType: "note",
          title: "PTFE \u5168\u95ED\u73AF\u8BF4\u660E",
          body: "\u8BBE\u5B9A\u76EE\u6807\uFF1A144 L/s \u805A\u56DB\u6C1F\u4E59\u70EF\uFF08= 1 \u952D/\u79D2\uFF09\u3002\n\u4E0B\u65B9\u300C\u7535\u89E3\u76D0\u9178\u300D\u5C06\u526F\u4EA7 HCl \u5168\u90E8\u56DE\u6536\u4E3A H\u2082 + Cl\u2082 \u9001\u56DE\u4E0A\u6E38\uFF0C\u51C0\u8017\u6C2F\u6C14\u5F52\u96F6\uFF01\u60AC\u505C\u9F7F\u8F6E\u53EF\u67E5\u770B GTL \u8D85\u9891\u7B97\u5F0F\u3002",
          color: "amber"
        }
      });
      targets.push({
        key: "fluid:gtceu:polytetrafluoroethylene",
        resourceKind: "fluid",
        resourceId: "gtceu:polytetrafluoroethylene",
        ratePerSec: 144,
        mode: "output"
      });
    } else if (preset === "platinum") {
      name = "\u793A\u4F8B \xB7 \u94C2\u7CFB\u91D1\u5C5E\u5904\u7406\u6838\u5FC3\u7EBF (Pt-Line)";
      description = "\u57FA\u4E8E GTL 1.4.5.5 \u771F\u5B9E\u914D\u65B9\uFF1A\u738B\u6C34\u79BB\u5FC3\u94C2\u6CE5 \u2192 \u7C97\u94C2\u7C89\u9499\u8FD8\u539F \u2192 \u94C2\u7C89 + \u6C2F\u5316\u9499\u7535\u89E3\u95ED\u73AF\u56DE\u6536\u9499\uFF01";
      const rAqua = byIdOrSearch(["gtceu:mixer/aqua_regia"]);
      const rPgs = byIdOrSearch(["gtceu:centrifuge/pgs_separation"]);
      const rPt = byIdOrSearch([
        "gtceu:large_chemical_reactor/raw_platinum_separation",
        "gtceu:chemical_reactor/raw_platinum_separation"
      ]);
      const rCaCl2 = byIdOrSearch(["gtceu:electrolyzer/decomposition_electrolyzing_calcium_chloride"]);
      pushRecipe(rAqua, 0, 120, 4);
      pushRecipe(rPgs, 420, 120, 4);
      pushRecipe(rPt, 840, 120, 4);
      pushRecipe(rCaCl2, 840, 390, 4);
      nodes.push({
        id: uid("note"),
        type: "noteNode",
        position: { x: 420, y: -115 },
        data: {
          nodeType: "note",
          title: "\u94C2\u7CFB\u95ED\u73AF\u63D0\u793A",
          body: "\u6C2F\u5316\u9499\u7535\u89E3\u628A\u9499\u7C89\u5B8C\u6574\u56DE\u6D41\uFF0C\u51C0\u8017\u9499 = 0\uFF01\n\u70B9\u51FB\u79BB\u5FC3\u673A\u53F3\u4FA7\u300C\u7C97\u94AF\u7C89 / \u60F0\u6027\u91D1\u5C5E\u6DF7\u5408\u7269\u300D\u69FD\u4F4D\u53EF\u6309 U \u7EE7\u7EED\u5C55\u5F00\u5B8C\u6574\u94C2\u7CFB\uFF01",
          color: "cyan"
        }
      });
      targets.push({
        key: "item:gtceu:platinum_dust",
        resourceKind: "item",
        resourceId: "gtceu:platinum_dust",
        ratePerSec: 1,
        mode: "output"
      });
    } else {
      const classic = preset === "radoxClassic";
      const direct = preset === "radoxQft";
      name = classic ? "\u62C9\u591A X \xB7 \u65E7\u7248\u8BBE\u5907\u5BF9\u7167" : direct ? "\u62C9\u591A X \xB7 \u53CC\u91CF\u5B50\u64CD\u7EB5\u8005" : "\u62C9\u591A X \xB7 \u5E76\u884C\u56DE\u6D41\u7EBF";
      description = direct ? "\u5916\u4F9B\u5F02\u6C19\u3001\u4E0D\u660E\u6DB2\u4F53\u3001\u5BCC\u5FEB\u5B50\u65F6\u95F4\u6D41\u4F53\u3001\u6C27\u7B49\u79BB\u5B50\u4F53\u53CA\u6C27\u5316\u7269\u7B49\u3002\u5236\u6C14\u9700\u91CF\u5B50\u53CD\u5E38\uFF0C\u4E0D\u6D88\u8017\u3002" : "\u62C9\u591A X \u6C14\u5206\u7ED9\u5BCC\u96C6\u5DE5\u5E8F\u548C\u91CF\u5B50\u64CD\u7EB5\u8005\u3002\u542F\u52A8\u9700\u9884\u5B58\u62C9\u591A X \u6C14\uFF0C\u7A33\u6001\u9700\u8865\u5145\u539F\u6CB9\u3002";
      const add = (recipe, machine, tier, amps, limit, count = 1, coil = 0) => {
        const rid = recipe.includes(":") ? recipe : "gtceu:" + recipe;
        const r = dataset.recipesById.get(rid);
        const m = dataset.machinesById.get("gtceu:" + machine);
        if (!r || !m?.types.includes(r.t)) throw Error("\u62C9\u591A X \u793A\u4F8B\u7F3A\u5C11\u5339\u914D\u673A\u578B\u6216\u914D\u65B9 " + rid);
        const cfg = buildMachineConfig(dataset, r, m.id);
        Object.assign(cfg, { voltageTier: tier, amps, parallelLimit: limit, coilIndex: coil });
        if (!classic) {
          cfg.hatchCount = count;
          cfg.amps = amps * count;
          Object.assign(cfg, suggestDefaultHatches(dataset.catalog, m, cfg, void 0, r));
          if (cfg.energyHatchId) cfg.energyLinked = { id: cfg.energyHatchId, count: cfg.energyHatchCount };
          if (cfg.laserHatchId) cfg.laserLinked = { id: cfg.laserHatchId, count: cfg.laserHatchCount };
          const supply = linkedPower(cfg);
          if (supply) Object.assign(cfg, { voltageTier: supply.tier, amps: supply.amps, hatchCount: supply.count });
        }
        nodes.push({ id: uid("node"), type: "machineNode", position: { x: nodes.length * 420, y: 300 }, data: cfg });
      };
      if (direct) {
        add("qft/radox_gas", "qft", 14, 2, 1);
        add("qft/radox", "qft", 14, 16, 64);
      } else if (classic) {
        add("electrolyzer/purified_xenoxene", "large_electrolyzer", 8, 4, 16);
        add("mixer/enriched_xenoxene", "large_mixer", 9, 4, 16);
        add("pyrolyse_oven/rawradox1", "pyrolyse_oven", 10, 4, 1);
        add("distillation_tower/rawradox", "distillation_tower", 9, 4, 1);
        add("cracker/crackedradox", "cracker", 9, 16, 1);
        add("distillation_tower/radox_gas", "distillation_tower", 9, 16, 1);
        add("gtladditions:qft/radox_easy", "qft", 14, 256, 16);
      } else {
        add("electrolyzer/purified_xenoxene", "large_electrolyzer", 12, 2, 8192);
        add("mixer/enriched_xenoxene", "large_mixer", 12, 2, 1024);
        add("pyrolyse_oven/rawradox1", "large_pyrolyse_oven", 12, 16, 1024, 2, 13);
        add("distillation_tower/rawradox", "large_distillery", 12, 16, 16384, 2);
        add("cracker/crackedradox", "large_cracker", 12, 16, 16384, 2, 13);
        add("distillation_tower/radox_gas", "large_distillery", 12, 4, 4096);
        add("gtladditions:qft/radox_easy", "qft", 14, 16384, 18);
      }
      targets.push({
        key: "fluid:gtceu:radox",
        resourceKind: "fluid",
        resourceId: "gtceu:radox",
        ratePerSec: 1440,
        mode: "output"
      });
      nodes.push({
        id: uid("note"),
        type: "noteNode",
        position: { x: 420, y: -135 },
        data: {
          nodeType: "note",
          title: name,
          body: description + (classic ? " \u539F\u59CB\u6863\u4F4D\u4E0E\u666E\u901A\u5355\u8DEF\u673A\u578B\uFF0C\u7528\u4E8E\u5BF9\u7167\u3002" : direct ? " \u4E24\u53F0\u4E3B\u673A\u4E0D\u542B\u4E0A\u6E38\u5236\u6599\u8BBE\u5907\u3002" : " \u5148\u56DE\u6D41\u4F9B\u6405\u62CC\uFF0C\u518D\u4F9B\u91CF\u5B50\u64CD\u7EB5\u8005\u3002\u6BCF\u6279\u6EE1\u5E76\u884C\u6405\u62CC\u9700 68,200 L \u6C14\u3002"),
          color: "violet"
        }
      });
    }
    const edges = autoWireNodes(dataset, nodes, []);
    const laidOut = autoLayoutPlan(nodes, edges);
    return {
      id: uid("plan"),
      name,
      description,
      updatedAt: Date.now(),
      version: 3,
      supply: {
        ...preset.startsWith("radox") && preset !== "radoxQft" ? { "fluid:gtceu:oil": "external" } : {},
        ...Object.fromEntries(
          (preset === "radoxQft" ? ["fluid:gtceu:radox_gas"] : preset.startsWith("radox") ? [
            "purified_xenoxene",
            "enriched_xenoxene",
            "rawradox",
            "superlightradox",
            "crackedradox",
            "radox_gas"
          ].map((x) => "fluid:gtceu:" + x) : preset === "ptfe" ? ["chlorine", "chloroform", "hydrochloric_acid", "hydrofluoric_acid", "tetrafluoroethylene"].map(
            (x) => "fluid:gtceu:" + x
          ) : [
            "fluid:gtceu:aqua_regia",
            "item:gtceu:platinum_raw_dust",
            "item:gtceu:calcium_chloride_dust",
            "item:gtceu:calcium_dust"
          ]).map((k) => [k, "internal"])
        )
      },
      nodes: laidOut,
      edges,
      targets,
      voidedResources: []
    };
  }
  var usePlannerStore = create((set, get) => {
    const mutateActivePlan = (updater, recordHistory = true) => {
      const { plans, activePlanId, dataset, past } = get();
      const cur = plans.find((p) => p.id === activePlanId);
      if (!cur) return;
      const nextPlan = { ...updater(cur), version: 3, updatedAt: Date.now() };
      if (nextPlan.edges !== cur.edges) nextPlan.edges = markFeedback(nextPlan.edges);
      const nextPlans = plans.map((p) => p.id === activePlanId ? nextPlan : p);
      const nextSolve = solveForPlan(nextPlan, dataset);
      persistPlans(nextPlans, activePlanId);
      set({
        plans: nextPlans,
        solveResult: nextSolve,
        ...recordHistory ? { past: [...past.slice(-39), cur], future: [] } : {}
      });
    };
    return {
      options: (patch) => mutateActivePlan((plan) => ({ ...plan, ...patch })),
      setSolveMode: (mode, autoFillBuilt = false) => {
        const { plans, activePlanId, dataset } = get();
        const cur = plans.find((p) => p.id === activePlanId);
        if (!cur || !dataset) return;
        const nextMode = mode === "capacity" ? "capacity" : "balance";
        const hasAnyBuilt = cur.nodes.some(
          (n) => n.data.nodeType === "machine" && n.data.builtCount != null
        );
        if ((cur.solveMode ?? "balance") === nextMode && (!autoFillBuilt || nextMode !== "capacity" || hasAnyBuilt)) {
          return;
        }
        const baseline = nextMode === "capacity" && autoFillBuilt && !hasAnyBuilt ? solveForPlan({ ...cur, solveMode: "balance" }, dataset) : null;
        mutateActivePlan((plan) => ({
          ...plan,
          solveMode: nextMode,
          nodes: baseline ? plan.nodes.map((n) => {
            if (n.data.nodeType !== "machine") return n;
            const sn = baseline.nodes[n.id];
            if (!sn?.physics.valid) return n;
            return { ...n, data: { ...n.data, builtCount: sn.ceilMachineCount } };
          }) : plan.nodes
        }));
      },
      fillBuiltFromSolved: () => {
        const { plans, activePlanId, dataset } = get();
        const cur = plans.find((p) => p.id === activePlanId);
        if (!cur || !dataset) return;
        const baseline = solveForPlan({ ...cur, solveMode: "balance" }, dataset);
        let changed = false;
        const nextNodes = cur.nodes.map((n) => {
          if (n.data.nodeType !== "machine") return n;
          const sn = baseline.nodes[n.id];
          if (!sn?.physics.valid) return n;
          if (n.data.builtCount === sn.ceilMachineCount) return n;
          changed = true;
          return { ...n, data: { ...n.data, builtCount: sn.ceilMachineCount } };
        });
        if (!changed) return;
        mutateActivePlan((plan) => ({ ...plan, nodes: nextNodes }));
      },
      clearBuiltCounts: () => {
        const { plans, activePlanId } = get();
        const cur = plans.find((p) => p.id === activePlanId);
        if (!cur) return;
        if (!cur.nodes.some((n) => n.data.nodeType === "machine" && n.data.builtCount != null)) return;
        mutateActivePlan((plan) => ({
          ...plan,
          nodes: plan.nodes.map(
            (n) => n.data.nodeType === "machine" && n.data.builtCount != null ? { ...n, data: { ...n.data, builtCount: null } } : n
          )
        }));
      },
      dataset: null,
      loading: true,
      loadError: null,
      expansionPreview: null,
      expansionOperatingView: "target",
      expansionFilter: "balanced",
      expansionFocusNodeId: null,
      openExpansionPreview: () => {
        const { plans, activePlanId, expansionPreview, expansionFilter, expansionOperatingView, expansionFocusNodeId } = get();
        const cur = plans.find((p) => p.id === activePlanId);
        if (!cur) return;
        if (expansionPreview && expansionPreview.planId === cur.id) return;
        const builtOverrides = {};
        for (const n of cur.nodes) {
          if (n.data.nodeType === "machine") {
            builtOverrides[n.id] = n.data.builtCount ?? null;
          }
        }
        set({
          expansionPreview: {
            planId: cur.id,
            targets: JSON.parse(JSON.stringify((cur.targets ?? []).filter((t) => t.mode === "output"))),
            builtOverrides,
            selectedCandidateId: null,
            candidateFilter: expansionFilter,
            focusNodeId: expansionFocusNodeId,
            confirmReuseRemoved: cur.expansionMeta?.confirmReuseRemoved ?? false,
            operatingView: expansionOperatingView
          }
        });
      },
      closeExpansionPreview: () => {
        set({ expansionPreview: null });
      },
      setPreviewTarget: (kind, resourceId, ratePerSec) => {
        const { plans, activePlanId } = get();
        const cur = plans.find((p) => p.id === activePlanId);
        if (!cur) return;
        if (!get().expansionPreview || get().expansionPreview.planId !== cur.id) {
          get().openExpansionPreview();
        }
        const draft = get().expansionPreview;
        if (!draft) return;
        const key2 = resourceKey(kind, resourceId);
        const nextTargets = draft.targets.filter((t) => !(t.key === key2 && t.mode === "output"));
        if (ratePerSec > 0) {
          nextTargets.push({ key: key2, resourceKind: kind, resourceId, ratePerSec, mode: "output" });
        }
        set({
          expansionPreview: {
            ...draft,
            targets: nextTargets
          }
        });
      },
      setPreviewBuiltCount: (nodeId, builtCount) => {
        const { plans, activePlanId } = get();
        const cur = plans.find((p) => p.id === activePlanId);
        if (!cur) return;
        if (!get().expansionPreview || get().expansionPreview.planId !== cur.id) {
          get().openExpansionPreview();
        }
        const draft = get().expansionPreview;
        if (!draft) return;
        set({
          expansionPreview: {
            ...draft,
            builtOverrides: {
              ...draft.builtOverrides,
              [nodeId]: builtCount == null ? null : Math.max(0, builtCount)
            }
          }
        });
      },
      fillPreviewBuiltCounts: (mode) => {
        const { plans, activePlanId, dataset } = get();
        const cur = plans.find((p) => p.id === activePlanId);
        if (!cur || !dataset) return;
        if (!get().expansionPreview || get().expansionPreview.planId !== cur.id) {
          get().openExpansionPreview();
        }
        const draft = get().expansionPreview;
        if (!draft) return;
        const nextOverrides = { ...draft.builtOverrides };
        if (mode === "clear") {
          for (const n of cur.nodes) {
            if (n.data.nodeType === "machine") nextOverrides[n.id] = null;
          }
        } else if (mode === "zero_unknown") {
          for (const n of cur.nodes) {
            if (n.data.nodeType === "machine" && nextOverrides[n.id] == null) {
              nextOverrides[n.id] = 0;
            }
          }
        } else {
          const baseSolve = solveForPlan({ ...cur, solveMode: "balance" }, dataset);
          for (const n of cur.nodes) {
            if (n.data.nodeType !== "machine") continue;
            const sn = baseSolve.nodes[n.id];
            if (sn?.physics.valid) nextOverrides[n.id] = sn.ceilMachineCount;
          }
        }
        set({
          expansionPreview: {
            ...draft,
            builtOverrides: nextOverrides
          }
        });
      },
      selectExpansionCandidate: (candidateId) => {
        const { plans, activePlanId } = get();
        const cur = plans.find((p) => p.id === activePlanId);
        if (!cur) return;
        if (!get().expansionPreview || get().expansionPreview.planId !== cur.id) {
          get().openExpansionPreview();
        }
        const draft = get().expansionPreview;
        if (!draft) return;
        set({
          expansionPreview: {
            ...draft,
            selectedCandidateId: candidateId
          }
        });
      },
      setExpansionFilter: (filter) => {
        const draft = get().expansionPreview;
        set({
          expansionFilter: filter,
          ...draft ? { expansionPreview: { ...draft, candidateFilter: filter } } : {}
        });
      },
      setExpansionFocusNode: (nodeId) => {
        const draft = get().expansionPreview;
        set({
          expansionFocusNodeId: nodeId,
          ...draft ? { expansionPreview: { ...draft, focusNodeId: nodeId } } : {}
        });
      },
      setExpansionConfirmReuse: (confirm) => {
        const draft = get().expansionPreview;
        if (draft) {
          set({ expansionPreview: { ...draft, confirmReuseRemoved: !!confirm } });
          return;
        }
        mutateActivePlan((plan) => ({
          ...plan,
          expansionMeta: {
            ...plan.expansionMeta ?? {},
            confirmReuseRemoved: !!confirm
          }
        }));
      },
      setExpansionOperatingView: (view2) => {
        const draft = get().expansionPreview;
        set({
          expansionOperatingView: view2,
          ...draft ? { expansionPreview: { ...draft, operatingView: view2 } } : {}
        });
      },
      saveExpansionAsNewPlan: (newName) => {
        const { plans, activePlanId, dataset, expansionPreview } = get();
        const cur = plans.find((p) => p.id === activePlanId);
        if (!cur || !dataset) return;
        const savedExp = validatePlan(
          {
            ...buildSavedExpansionPlan(cur, dataset, expansionPreview, newName),
            id: uid("plan")
          },
          dataset,
          false
        );
        const nextPlans = [savedExp, ...plans];
        persistPlans(nextPlans, savedExp.id);
        set({
          plans: nextPlans,
          activePlanId: savedExp.id,
          solveResult: solveForPlan(savedExp, dataset),
          expansionPreview: null,
          past: [],
          future: []
        });
      },
      confirmExpansionBuilt: () => {
        if (get().expansionPreview) throw new Error("\u9884\u89C8\u4E0D\u80FD\u76F4\u63A5\u786E\u8BA4\u5EFA\u6210\uFF0C\u8BF7\u5148\u53E6\u5B58\u65B9\u6848\u6216\u53D6\u6D88\u9884\u89C8");
        const { plans, activePlanId, dataset } = get();
        const cur = plans.find((p) => p.id === activePlanId);
        if (!cur || !dataset) return;
        const confirmed = applyConfirmExpansionBuilt(cur, dataset);
        mutateActivePlan(() => confirmed, true);
      },
      plans: [],
      activePlanId: "",
      solveResult: EMPTY_SOLVE,
      past: [],
      future: [],
      rateUnit: "s",
      overviewOpen: true,
      jeiOpen: true,
      recipePicker: null,
      planLibraryOpen: false,
      utilityModalOpen: false,
      helpOpen: false,
      canvasSearchOpen: false,
      fitViewTrigger: 0,
      focusRequest: null,
      init: async () => {
        set({ loading: true, loadError: null });
        try {
          const dataset = await loadGtlDataset();
          let plans = [];
          let activeId = "";
          let storageNotice;
          lastGood = void 0;
          let found = false;
          for (const key2 of [CURRENT, BACKUP, STORAGE_KEY]) {
            let raw;
            try {
              raw = localStorage.getItem(key2);
            } catch {
              storageNotice = "\u65E0\u6CD5\u8BFB\u53D6\u672C\u5730\u5B58\u50A8\uFF0C\u8BF7\u4ECE\u89C4\u5212\u5E93\u5BFC\u51FA\u5907\u4EFD\u3002";
              found = true;
              break;
            }
            if (!raw) continue;
            found = true;
            try {
              const decoded = JSON.parse(raw);
              const list = key2 === STORAGE_KEY ? decoded : decoded.plans;
              if (!Array.isArray(list)) continue;
              const checked = [];
              for (const p of list) {
                try {
                  const plan = validatePlan(p, dataset, p.version !== 3);
                  if (!checked.some((x) => x.id === plan.id)) checked.push(plan);
                } catch {
                }
              }
              if (!checked.length) continue;
              if (checked.length !== list.length) {
                try {
                  localStorage.setItem(CURRENT + "_isolated_" + Date.now(), raw);
                } catch {
                }
                storageNotice = "\u5DF2\u9694\u79BB " + (list.length - checked.length) + " \u4E2A\u5F02\u5E38\u65B9\u6848\uFF0C\u539F\u59CB\u6570\u636E\u5DF2\u4FDD\u7559\u3002";
              } else if (key2 === BACKUP) storageNotice = "\u5DF2\u4ECE\u4E0A\u4E00\u6B21\u6709\u6548\u5FEB\u7167\u6062\u590D\u3002";
              else if (key2 === STORAGE_KEY)
                storageNotice = "\u5DF2\u8BFB\u53D6\u65E7\u7248\u65B9\u6848\uFF0C\u4FDD\u7559\u65E7\u5B58\u6863\u3002\u5355\u65B9\u5757\u89C4\u683C\u548C\u8D85\u9891\u6309\u6574\u5408\u5305\u91CD\u7B97\uFF0C\u5E9F\u5F03\u8BBE\u5907\u8BF7\u624B\u52A8\u66FF\u6362\u3002";
              plans = checked;
              activeId = (key2 === STORAGE_KEY ? localStorage.getItem(ACTIVE_PLAN_KEY) : decoded.activeId) || "";
              lastGood = JSON.stringify({ plans, activeId });
              break;
            } catch {
              continue;
            }
          }
          if (!plans.length) {
            const sample = buildRealSamplePlan(dataset, "ptfe");
            plans = [sample];
            activeId = sample.id;
            if (found) {
              try {
                const raw = localStorage.getItem(CURRENT);
                if (raw) localStorage.setItem(CURRENT + "_isolated_" + Date.now(), raw);
              } catch {
                storageNotice = "\u672C\u5730\u5B58\u50A8\u4E0D\u53EF\u7528\uFF0C\u6682\u65F6\u8F7D\u5165\u793A\u4F8B\uFF0C\u8BF7\u4ECE\u89C4\u5212\u5E93\u5BFC\u51FA\u4FEE\u6539\u3002";
              }
              storageNotice ??= "\u5B58\u6863\u5F02\u5E38\uFF0C\u539F\u6570\u636E\u5DF2\u4FDD\u7559\uFF0C\u6682\u65F6\u8F7D\u5165\u793A\u4F8B\u3002";
            } else if (!persistPlans(plans, activeId)) storageNotice = get().storageNotice;
          }
          if (!plans.some((p) => p.id === activeId)) {
            activeId = plans[0].id;
          }
          const activePlan = plans.find((p) => p.id === activeId);
          const solveResult = solveForPlan(activePlan, dataset);
          set({
            dataset,
            storageNotice,
            loading: false,
            plans,
            activePlanId: activeId,
            solveResult,
            fitViewTrigger: get().fitViewTrigger + 1
          });
        } catch (err) {
          set({
            loading: false,
            loadError: err instanceof Error ? err.message : String(err)
          });
        }
      },
      onNodesChange: (changes) => {
        const hasRemove = changes.some((c) => c.type === "remove");
        const hasDragEnd = changes.some((c) => c.type === "position" && c.dragging === false);
        if (hasRemove) {
          mutateActivePlan((plan) => {
            const nextNodes2 = applyNodeChanges(changes, plan.nodes);
            const remainingIds = new Set(nextNodes2.map((n) => n.id));
            const nextEdges = plan.edges.filter(
              (e) => remainingIds.has(e.source) && remainingIds.has(e.target)
            );
            return { ...plan, nodes: nextNodes2, edges: nextEdges };
          }, true);
          return;
        }
        const { plans, activePlanId } = get();
        const cur = plans.find((p) => p.id === activePlanId);
        if (!cur) return;
        const positions = /* @__PURE__ */ new Map();
        for (const change of changes) {
          if (change.type === "position" && change.position) positions.set(change.id, change.position);
        }
        let changed = false;
        const nextNodes = cur.nodes.map((node) => {
          const pos = positions.get(node.id);
          if (!pos || node.position.x === pos.x && node.position.y === pos.y) return node;
          changed = true;
          return { ...node, position: pos };
        });
        if (!changed) return;
        const nextPlan = { ...cur, nodes: nextNodes, updatedAt: Date.now() };
        const nextPlans = plans.map((p) => p.id === activePlanId ? nextPlan : p);
        if (hasDragEnd) persistPlans(nextPlans, activePlanId);
        set({ plans: nextPlans, ...hasDragEnd ? { past: [...get().past.slice(-39), cur], future: [] } : {} });
      },
      onEdgesChange: (changes) => {
        const hasRemove = changes.some((c) => c.type === "remove");
        if (hasRemove) {
          mutateActivePlan((plan) => {
            const nextEdges2 = applyEdgeChanges(changes, plan.edges);
            return { ...plan, edges: nextEdges2 };
          }, true);
          return;
        }
        const { plans, activePlanId } = get();
        const cur = plans.find((p) => p.id === activePlanId);
        if (!cur) return;
        const nextEdges = applyEdgeChanges(changes, cur.edges);
        const nextPlans = plans.map((p) => p.id === activePlanId ? { ...p, edges: nextEdges } : p);
        set({ plans: nextPlans });
      },
      onConnect: (connection) => {
        if (!connection.source || !connection.target || connection.source === connection.target) return;
        const srcHandle = connection.sourceHandle || "";
        const tgtHandle = connection.targetHandle || "";
        let resourceKind = "item";
        let resourceId = "unknown";
        const parseHandle = (h) => {
          if (h.startsWith("out:item:") || h.startsWith("in:item:")) {
            return { kind: "item", id: h.slice(h.indexOf(":item:") + 6) };
          }
          if (h.startsWith("out:fluid:") || h.startsWith("in:fluid:")) {
            return { kind: "fluid", id: h.slice(h.indexOf(":fluid:") + 7) };
          }
          if (h === "out:power" || h === "in:power") {
            return { kind: "power", id: "gtceu:eu" };
          }
          return null;
        };
        const a = parseHandle(srcHandle), b = parseHandle(tgtHandle);
        if (!a || !b || a.kind !== b.kind || a.id !== b.id || !srcHandle.startsWith("out:") || !tgtHandle.startsWith("in:"))
          return;
        const parsed = a;
        if (parsed) {
          resourceKind = parsed.kind;
          resourceId = parsed.id;
        }
        mutateActivePlan((plan) => {
          const dup = plan.edges.some(
            (e) => e.source === connection.source && e.target === connection.target && e.data.resourceKind === resourceKind && e.data.resourceId === resourceId
          );
          if (dup) return plan;
          return {
            ...plan,
            edges: [
              ...plan.edges,
              {
                id: uid("edge"),
                source: connection.source,
                sourceHandle: connection.sourceHandle,
                target: connection.target,
                targetHandle: connection.targetHandle,
                data: { resourceKind, resourceId }
              }
            ]
          };
        }, true);
      },
      addRecipeNode: (recipe, opts) => {
        const { dataset } = get();
        if (!dataset) return;
        mutateActivePlan((plan) => {
          const cfg = buildMachineConfig(dataset, recipe, opts?.machineId, plan.maxTier);
          const picked = {};
          if (opts?.inputChoices) {
            for (const [k, id] of Object.entries(opts.inputChoices)) {
              const idx = Number(k);
              if (Number.isInteger(idx) && typeof id === "string" && recipe.ii?.[idx]?.alts?.includes(id)) {
                picked[idx] = id;
              }
            }
          }
          const follow = opts?.connectTo;
          if (follow?.side === "output" && follow.kind === "item") {
            const idx = recipe.ii?.findIndex((i, slot) => !(slot in picked) && i.alts?.includes(follow.resourceId)) ?? -1;
            if (idx >= 0) picked[idx] = follow.resourceId;
          }
          if (opts?.preferInputId) {
            const idx = recipe.ii?.findIndex((i, slot) => !(slot in picked) && i.alts?.includes(opts.preferInputId)) ?? -1;
            if (idx >= 0) picked[idx] = opts.preferInputId;
          }
          if (Object.keys(picked).length > 0) cfg.inputChoices = picked;
          let position = opts?.position;
          if (!position && opts?.connectTo) {
            const anchor = plan.nodes.find((n) => n.id === opts.connectTo.nodeId);
            if (anchor) {
              const dx = opts.connectTo.side === "input" ? -420 : 420;
              const sameColCount = plan.nodes.filter(
                (n) => Math.abs(n.position.x - (anchor.position.x + dx)) < 160
              ).length;
              position = {
                x: anchor.position.x + dx,
                y: anchor.position.y + sameColCount * 240 - (sameColCount > 0 ? 120 : 0)
              };
            }
          }
          if (!position) {
            const maxX = plan.nodes.reduce((m, n) => Math.max(m, n.position.x), -200);
            position = { x: plan.nodes.length === 0 ? 120 : maxX + 390, y: 120 };
          }
          const newId = uid("node");
          const nextNodes = [
            ...plan.nodes,
            { id: newId, type: "machineNode", position, data: cfg }
          ];
          let nextEdges = [...plan.edges];
          if (opts?.connectTo) {
            const ct = opts.connectTo;
            const isUpstream = ct.side === "input";
            const source = isUpstream ? newId : ct.nodeId;
            const target = isUpstream ? ct.nodeId : newId;
            const receiver = isUpstream ? plan.nodes.find((n) => n.id === target)?.data : cfg;
            const inputs = receiver?.nodeType === "machine" ? resolveInputs(dataset.recipesById.get(receiver.recipeId), receiver) : void 0;
            const isTool = (ct.kind === "item" ? inputs?.ii : inputs?.fi)?.some(
              (i) => i.id === ct.resourceId && i.ch === 0
            );
            if (!isTool)
              nextEdges.push({
                id: uid("edge"),
                source,
                sourceHandle: `out:${ct.kind}:${ct.resourceId}`,
                target,
                targetHandle: `in:${ct.kind}:${ct.resourceId}`,
                data: { resourceKind: ct.kind, resourceId: ct.resourceId }
              });
          }
          if (!plan.strictEdges && opts?.autoWire !== false) {
            nextEdges = autoWireNodes(dataset, nextNodes, nextEdges);
          }
          return { ...plan, nodes: nextNodes, edges: nextEdges };
        }, true);
      },
      addStickyNote: (position, init2) => {
        mutateActivePlan((plan) => {
          const pos = position ?? {
            x: 160 + plan.nodes.length % 4 * 60,
            y: -120 + plan.nodes.length % 3 * 40
          };
          const data = {
            nodeType: "note",
            title: init2?.title ?? "\u5DE5\u827A\u4FBF\u7B7E",
            body: init2?.body ?? "\u5728\u6B64\u8BB0\u5F55\u95ED\u73AF\u56DE\u6D41\u3001\u6EA2\u51FA\u9500\u6BC1\u6216 AE2 \u6837\u677F\u63D0\u793A\u2026",
            color: init2?.color ?? "amber"
          };
          return {
            ...plan,
            nodes: [...plan.nodes, { id: uid("note"), type: "noteNode", position: pos, data }]
          };
        }, true);
      },
      addUtilityNode: (config, position) => {
        mutateActivePlan((plan) => {
          const pos = position ?? { x: 100, y: 360 };
          const data = { nodeType: "utility", ...config };
          return {
            ...plan,
            nodes: [...plan.nodes, { id: uid("util"), type: "utilityNode", position: pos, data }]
          };
        }, true);
      },
      // A whole-factory fill is one edit. Keep undo/redo and durable snapshots in sync.
      applyHatches: (patches) => {
        mutateActivePlan((plan) => ({
          ...plan,
          nodes: plan.nodes.map((n) => {
            const patch = patches.get(n.id);
            return patch && n.data.nodeType === "machine" ? { ...n, data: { ...n.data, ...patch } } : n;
          })
        }));
      },
      updateMachineConfig: (nodeId, patch) => {
        const ds = get().dataset;
        if (!ds) return;
        mutateActivePlan((plan) => {
          const nodes = plan.nodes.map((n) => {
            if (n.id !== nodeId || n.data.nodeType !== "machine") return n;
            const cfg2 = n.data;
            const r = ds.recipesById.get(cfg2.recipeId);
            const defaults = patch.machineId && r ? buildMachineConfig(ds, r, patch.machineId, plan.maxTier) : cfg2;
            return {
              ...n,
              data: {
                ...defaults,
                pinnedCount: cfg2.pinnedCount,
                builtCount: cfg2.builtCount,
                customLabel: cfg2.customLabel,
                collapsed: cfg2.collapsed,
                inputChoices: cfg2.inputChoices,
                ...cfg2.elevatorTier != null ? { elevatorTier: cfg2.elevatorTier } : {},
                ...cfg2.elevatorMk2 != null ? { elevatorMk2: cfg2.elevatorMk2 } : {},
                ...cfg2.moduleTier != null ? { moduleTier: cfg2.moduleTier } : {},
                energyHatchId: cfg2.energyHatchId,
                energyHatchCount: cfg2.energyHatchCount,
                energyHatches: cfg2.energyHatches,
                laserHatchId: cfg2.laserHatchId,
                laserHatchCount: cfg2.laserHatchCount,
                laserHatches: cfg2.laserHatches,
                maintenanceHatchId: cfg2.maintenanceHatchId,
                maintenanceHatchCount: cfg2.maintenanceHatchCount,
                maintenanceDurationMultiplier: cfg2.maintenanceDurationMultiplier,
                coilCount: cfg2.coilCount,
                ...patch.machineId ? validParts(ds.catalog, ds.machinesById.get(patch.machineId), cfg2, r) : {},
                ...patch.amps != null || patch.voltageTier != null || patch.hatchCount != null ? { energyLinked: null, energyLinkedHatches: null, laserLinked: null, laserLinkedHatches: null } : {},
                ...patch,
                ...patch.batchSize === 0 && cfg2.machineId === "gtceu:advanced_multi_smelter" ? { batchSize: void 0 } : {}
              }
            };
          });
          if (!patch.inputChoices) {
            const before = plan.nodes.find((n) => n.id === nodeId)?.data;
            const changed = patch.machineId && patch.machineId !== before.machineId;
            const edges2 = plan.edges.filter(
              (e) => e.target !== nodeId || e.data.resourceKind !== "fluid" || !["gtceu:steam", "gtceu:lubricant", "gtceu:liquid_oxygen", "gtceu:oxygen"].includes(
                e.data.resourceId
              ) || ds.recipesById.get(before.recipeId)?.fi?.some((i) => i.id === e.data.resourceId) || !changed && !(patch.oxygenBoost === false && e.data.resourceId.endsWith("oxygen"))
            );
            return { ...plan, nodes, edges: edges2 };
          }
          const cfg = nodes.find((n) => n.id === nodeId).data;
          const inputs = resolveInputs(ds.recipesById.get(cfg.recipeId), cfg)?.ii ?? [];
          const edges = plan.edges.filter(
            (e) => e.target !== nodeId || e.data.resourceKind !== "item" || inputs.some((i) => i.id === e.data.resourceId && i.ch !== 0)
          );
          return { ...plan, nodes, edges: plan.strictEdges ? edges : autoWireNodes(ds, nodes, edges) };
        });
      },
      updateNodeData: (nodeId, patch) => {
        mutateActivePlan(
          (plan) => ({
            ...plan,
            nodes: plan.nodes.map(
              (n) => n.id === nodeId ? { ...n, data: { ...n.data, ...patch } } : n
            )
          }),
          false
        );
      },
      deleteNode: (nodeId) => {
        mutateActivePlan(
          (plan) => ({
            ...plan,
            nodes: plan.nodes.filter((n) => n.id !== nodeId),
            edges: plan.edges.filter((e) => e.source !== nodeId && e.target !== nodeId)
          }),
          true
        );
      },
      deleteEdge: (edgeId) => {
        mutateActivePlan(
          (plan) => ({
            ...plan,
            edges: plan.edges.filter((e) => e.id !== edgeId)
          }),
          true
        );
      },
      autoWireAll: () => {
        const { dataset } = get();
        if (!dataset) return;
        mutateActivePlan(
          (plan) => ({
            ...plan,
            edges: autoWireNodes(dataset, plan.nodes, plan.edges)
          }),
          true
        );
      },
      autoArrange: (heights) => {
        mutateActivePlan(
          (plan) => ({
            ...plan,
            nodes: autoLayoutPlan(plan.nodes, plan.edges, heights ?? {})
          }),
          true
        );
        set({ fitViewTrigger: get().fitViewTrigger + 1 });
      },
      setTargetRate: (kind, resourceId, ratePerSec, mode) => {
        const key2 = resourceKey(kind, resourceId);
        mutateActivePlan((plan) => {
          const filtered = plan.targets.filter((t) => !(t.key === key2 && t.mode === mode));
          if (ratePerSec > 0) {
            filtered.push({ key: key2, resourceKind: kind, resourceId, ratePerSec, mode });
          }
          const supply = { ...plan.supply };
          if (mode === "input") delete supply[key2];
          return { ...plan, targets: filtered, supply };
        }, true);
      },
      removeTarget: (key2) => {
        mutateActivePlan(
          (plan) => ({
            ...plan,
            targets: plan.targets.filter((t) => t.key !== key2)
          }),
          true
        );
      },
      toggleVoidResource: (key2) => {
        mutateActivePlan((plan) => {
          const cur = new Set(plan.voidedResources ?? []);
          if (cur.has(key2)) cur.delete(key2);
          else cur.add(key2);
          return { ...plan, voidedResources: Array.from(cur) };
        }, true);
      },
      undo: () => {
        const { past, future, plans, activePlanId, dataset } = get();
        if (past.length === 0) return;
        const prev = past[past.length - 1];
        const cur = plans.find((p) => p.id === activePlanId);
        const nextPlans = plans.map((p) => p.id === activePlanId ? prev : p);
        persistPlans(nextPlans, activePlanId);
        set({
          plans: nextPlans,
          solveResult: solveForPlan(prev, dataset),
          past: past.slice(0, -1),
          future: cur ? [cur, ...future.slice(0, 39)] : future
        });
      },
      redo: () => {
        const { past, future, plans, activePlanId, dataset } = get();
        if (future.length === 0) return;
        const next = future[0];
        const cur = plans.find((p) => p.id === activePlanId);
        const nextPlans = plans.map((p) => p.id === activePlanId ? next : p);
        persistPlans(nextPlans, activePlanId);
        set({
          plans: nextPlans,
          solveResult: solveForPlan(next, dataset),
          past: cur ? [...past.slice(-39), cur] : past,
          future: future.slice(1)
        });
      },
      createPlan: (name) => {
        const { plans, dataset } = get();
        const np = {
          version: 3,
          id: uid("plan"),
          name: name.trim() || `\u65B0\u4EA7\u7EBF ${plans.length + 1}`,
          updatedAt: Date.now(),
          nodes: [],
          edges: [],
          targets: [],
          voidedResources: []
        };
        const nextPlans = [np, ...plans];
        persistPlans(nextPlans, np.id);
        set({
          plans: nextPlans,
          activePlanId: np.id,
          solveResult: solveForPlan(np, dataset),
          expansionPreview: null,
          past: [],
          future: []
        });
      },
      switchPlan: (id) => {
        const { plans, dataset } = get();
        const target = plans.find((p) => p.id === id);
        if (!target) return;
        persistPlans(plans, id);
        set({
          activePlanId: id,
          solveResult: solveForPlan(target, dataset),
          expansionPreview: null,
          past: [],
          future: [],
          fitViewTrigger: get().fitViewTrigger + 1
        });
      },
      renamePlan: (id, name) => {
        const { plans, activePlanId } = get();
        const nextPlans = plans.map((p) => p.id === id ? { ...p, name, updatedAt: Date.now() } : p);
        persistPlans(nextPlans, activePlanId);
        set({ plans: nextPlans });
      },
      duplicatePlan: (id) => {
        const { plans, dataset } = get();
        const src = plans.find((p) => p.id === id);
        if (!src) return;
        const copy = {
          ...JSON.parse(JSON.stringify(src)),
          id: uid("plan"),
          name: `${src.name} (\u526F\u672C)`,
          updatedAt: Date.now()
        };
        const nextPlans = [copy, ...plans];
        persistPlans(nextPlans, copy.id);
        set({
          plans: nextPlans,
          activePlanId: copy.id,
          solveResult: solveForPlan(copy, dataset),
          expansionPreview: null,
          past: [],
          future: []
        });
      },
      deletePlan: (id) => {
        const { plans, activePlanId, dataset } = get();
        if (plans.length <= 1) return;
        const nextPlans = plans.filter((p) => p.id !== id);
        const nextActive = id === activePlanId ? nextPlans[0].id : activePlanId;
        const activeObj = nextPlans.find((p) => p.id === nextActive);
        persistPlans(nextPlans, nextActive);
        set({
          plans: nextPlans,
          activePlanId: nextActive,
          solveResult: solveForPlan(activeObj, dataset),
          expansionPreview: null,
          past: [],
          future: []
        });
      },
      importPlanJson: (jsonText) => {
        const { plans, dataset } = get();
        try {
          const parsed = JSON.parse(jsonText);
          if (!parsed || !Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
            return { ok: false, error: "JSON \u683C\u5F0F\u65E0\u6548\uFF1A\u7F3A\u5C11 nodes \u6216 edges \u5B57\u6BB5" };
          }
          if (!dataset) throw Error("\u6570\u636E\u5C1A\u672A\u5C31\u7EEA");
          const imported = validatePlan(
            { ...parsed, id: uid("plan"), name: parsed.name ?? "\u5BFC\u5165\u7684\u4EA7\u7EBF\u65B9\u6848", updatedAt: Date.now() },
            dataset,
            parsed.version !== 3
          );
          const solveResult = solveForPlan(imported, dataset);
          const nextPlans = [imported, ...plans];
          if (!persistPlans(nextPlans, imported.id)) throw Error("\u7A7A\u95F4\u4E0D\u8DB3\uFF0C\u5BFC\u5165\u672A\u4FDD\u5B58");
          set({
            plans: nextPlans,
            activePlanId: imported.id,
            solveResult,
            expansionPreview: null,
            past: [],
            future: [],
            fitViewTrigger: get().fitViewTrigger + 1
          });
          return { ok: true };
        } catch (e) {
          return { ok: false, error: e instanceof Error ? e.message : "\u89E3\u6790 JSON \u5931\u8D25" };
        }
      },
      exportActivePlanJson: () => {
        const { plans, activePlanId } = get();
        const cur = plans.find((p) => p.id === activePlanId);
        return JSON.stringify(cur ?? {}, null, 2);
      },
      loadPresetPlan: (preset) => {
        const { plans, dataset } = get();
        if (!dataset) return;
        const sample = buildRealSamplePlan(dataset, preset);
        const nextPlans = [sample, ...plans];
        persistPlans(nextPlans, sample.id);
        set({
          plans: nextPlans,
          activePlanId: sample.id,
          solveResult: solveForPlan(sample, dataset),
          expansionPreview: null,
          past: [],
          future: [],
          planLibraryOpen: false,
          fitViewTrigger: get().fitViewTrigger + 1
        });
      },
      setRateUnit: (rateUnit) => set({ rateUnit }),
      toggleOverview: () => set((s) => ({ overviewOpen: !s.overviewOpen })),
      toggleJei: () => set((s) => ({ jeiOpen: !s.jeiOpen })),
      openRecipePicker: (st) => set({ recipePicker: { ...st, open: true } }),
      closeRecipePicker: () => set({ recipePicker: null }),
      setPlanLibraryOpen: (planLibraryOpen) => set({ planLibraryOpen }),
      setUtilityModalOpen: (utilityModalOpen) => set({ utilityModalOpen }),
      setHelpOpen: (helpOpen) => set({ helpOpen }),
      setCanvasSearchOpen: (canvasSearchOpen) => set({ canvasSearchOpen }),
      focusNodes: (nodeIds) => {
        if (!nodeIds.length) return;
        const idSet = new Set(nodeIds);
        const { plans, activePlanId, focusRequest } = get();
        const cur = plans.find((p) => p.id === activePlanId);
        if (!cur) return;
        const nextNodes = cur.nodes.map((n) => ({
          ...n,
          selected: idSet.has(n.id)
        }));
        const nextPlans = plans.map((p) => p.id === activePlanId ? { ...cur, nodes: nextNodes } : p);
        set({
          plans: nextPlans,
          focusRequest: { nodeIds, seq: (focusRequest?.seq ?? 0) + 1 }
        });
      },
      setAllMachinesCollapsed: (collapsed) => {
        const { plans, activePlanId } = get();
        const cur = plans.find((p) => p.id === activePlanId);
        if (!cur) return;
        const nextPlan = {
          ...cur,
          updatedAt: Date.now(),
          nodes: cur.nodes.map(
            (n) => n.data.nodeType === "machine" ? { ...n, data: { ...n.data, collapsed } } : n
          )
        };
        const nextPlans = plans.map((p) => p.id === activePlanId ? nextPlan : p);
        persistPlans(nextPlans, activePlanId);
        set({ plans: nextPlans });
      },
      triggerFitView: () => set((s) => ({ fitViewTrigger: s.fitViewTrigger + 1 }))
    };
  });

  // core/engine/optimize.ts
  var close = (a, b) => Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a), Math.abs(b));
  var feasible = (s) => s.status === "optimal" || s.status === "feasible";
  function preservesLine(base, next) {
    if (!feasible(next) || next.resources.some((x) => (x.deficit ?? 0) > 1e-7)) return false;
    for (const [id, old] of Object.entries(base.nodes)) {
      const now = next.nodes[id];
      if (!now || !close(old.machineCount * old.physics.craftsPerSec, now.machineCount * now.physics.craftsPerSec)) return false;
      for (const side of ["inputRates", "outputRates"]) {
        for (const k of /* @__PURE__ */ new Set([...Object.keys(old[side]), ...Object.keys(now[side])]))
          if (k !== "power" && !close(old[side][k] ?? 0, now[side][k] ?? 0)) return false;
      }
    }
    return base.basis.pinnedNodeIds.every((id) => close(next.nodes[id].utilization, 1));
  }
  function optimizeMachine(plan, ds, base, id, count, exact, line) {
    if (!Number.isSafeInteger(count) || count < 1) throw Error("\u8BF7\u8F93\u5165\u6B63\u6574\u6570\u53F0\u6570");
    if (base.solveMode !== "balance") throw Error("\u8BF7\u5207\u56DE\u76EE\u6807\u914D\u5E73\u6A21\u5F0F");
    if (base.basis.kind === "preview") throw Error("\u8BF7\u5148\u9501\u5B9A\u672B\u7AEF\u673A\u5668\u6EE1\u8F7D\u53F0\u6570\uFF0C\u6216\u8BBE\u7F6E\u76EE\u6807\u4EA7\u91CF");
    if (!feasible(base) || base.resources.some((x) => (x.deficit ?? 0) > 1e-7)) throw Error("\u8BF7\u5148\u89E3\u51B3\u539F\u65B9\u6848\u7684\u914D\u5E73\u7F3A\u53E3");
    const cfg = plan.nodes.find((n) => n.id === id)?.data, old = base.nodes[id];
    if (cfg?.nodeType !== "machine") throw Error("\u8BF7\u9009\u62E9\u673A\u5668\u5DE5\u5E8F");
    if (cfg.pinnedCount != null) throw Error("\u6B64\u5DE5\u5E8F\u5DF2\u6EE1\u8F7D\u9501\u5B9A\u3002\u8BF7\u4FDD\u7559\u672B\u7AEF\u9501\u5B9A\uFF0C\u53EA\u4F18\u5316\u672A\u9501\u5B9A\u7684\u4E0A\u6E38\u5DE5\u5E8F");
    if (!old?.physics.valid || !(old.machineCount > 0)) throw Error("\u8BE5\u5DE5\u5E8F\u672A\u53C2\u4E0E\u914D\u5E73\uFF0C\u8BF7\u68C0\u67E5\u8FDE\u7EBF\u548C\u673A\u5668\u914D\u7F6E");
    const m = ds.machinesById.get(cfg.machineId), r = resolveInputs(ds.recipesById.get(cfg.recipeId), cfg);
    const rules = hatchRules(m, r);
    if (!m || !r || fixedTier(m) || !rules.energyMax || !old.physics.actualEUt || old.physics.generatedEUt)
      throw Error("\u4EC5\u652F\u6301\u53EF\u8C03\u80FD\u6E90\u4ED3\u7684\u8017\u7535\u591A\u65B9\u5757\u673A\u5668");
    if (!line && (getConfiguredHatches(cfg, "laser").length || getLinkedHatches(cfg, "laser").length))
      throw Error("\u5DF2\u88C5\u6FC0\u5149\u9776\u4ED3\uFF0C\u6682\u4E0D\u652F\u6301\u6DF7\u5408\u4F9B\u7535\u4F18\u5316");
    const demand = old.physics.craftsPerSec * old.machineCount;
    const tier = plan.maxTier ?? 14, catalog = getHatchCatalog(ds.catalog);
    const options = catalog.energy.filter((h) => h.tier <= tier && rules.allowsPart(h));
    const limits = m.supportsParallelHatch && structures[m.id]?.[5] ? PARALLEL_PRESETS.filter((n) => n <= Math.max(1, 4 ** (tier - 2)) && (n === 1 || tier >= 5)) : [cfg.parallelLimit];
    if (Object.keys(validParts(ds.catalog, m, cfg, r)).some((k) => k.startsWith("maintenance"))) throw Error("\u8BF7\u5148\u4FEE\u6B63\u7EF4\u62A4\u4ED3\u914D\u7F6E");
    const current = getConfiguredHatches(cfg, "energy");
    const laserSlots = getConfiguredHatches(cfg, "laser");
    const motor = cfg.moduleTier ?? 1;
    const motors = line?.motors && spaceModule(m) ? Array.from({ length: 8 - motor }, (_, i) => motor + i) : [motor];
    const boosted = [...r.ii ?? [], ...r.fi ?? [], ...r.io ?? [], ...r.fo ?? []].filter((x) => x.b);
    const original = old.physics;
    const laserOptions = catalog.laser.filter((h) => h.tier <= tier && rules.allows(h, 1));
    const order = (a, b) => (line ? a.required - b.required : 0) || (close(a.average, b.average) ? 0 : a.average - b.average) || a.peak - b.peak || a.motor - b.motor || a.limit - b.limit || a.changes - b.changes || a.slots - b.slots || a.tier - b.tier || a.power - b.power || a.peak - b.peak;
    const candidates = /* @__PURE__ */ new Map();
    let tested = 0, minCount = Infinity;
    const supplies = /* @__PURE__ */ new Map();
    function register(parts, laserParts = []) {
      const slots = parts.map((h) => ({ id: h.id, count: 1 }));
      const patch = {
        ...buildHatchPatch("energy", slots),
        ...buildLinkedPatch("energy", slots),
        ...line ? { ...buildHatchPatch("laser", laserParts), ...buildLinkedPatch("laser", laserParts) } : {}
      };
      const supply = linkedPower({ ...cfg, ...patch });
      if (!supply || supply.tier > tier) return;
      const key2 = [supply.tier, supply.count, supply.amps, supply.power].join("/");
      const changed = Number(!sameHatchSlots(current, slots)) + Number(!sameHatchSlots(laserSlots, laserParts));
      const energy = [...parts.map((h) => h.name), ...laserParts.map((h) => (h.count > 1 ? h.count + "\xD7" : "") + catalog.byId.get(h.id)?.name)].join(" + ");
      const prev = supplies.get(key2);
      if (prev && prev.changed <= changed) return;
      supplies.set(key2, {
        patch: { ...patch, voltageTier: supply.tier, amps: supply.amps, hatchCount: supply.count },
        energy,
        power: supply.power,
        tier: supply.tier,
        changed,
        slots: parts.length + laserParts.reduce((n, h) => n + h.count, 0)
      });
    }
    const canKeepLaser = line && laserSlots.length && laserSlots.every((x) => (catalog.byId.get(x.id)?.tier ?? 99) <= tier) && !Object.keys(validParts(ds.catalog, m, cfg, r)).some((k) => k.startsWith("laser"));
    function registerEnergy(parts) {
      if (!rules.allowsSet("energy", parts.map((opt) => ({ opt, count: 1 })))) return;
      register(parts);
      if (canKeepLaser) register(parts, laserSlots);
    }
    function evaluate(supply) {
      for (const mk of motors) for (const limit of limits) {
        const patch = { ...supply.patch, parallelLimit: limit, ...mk !== motor ? { moduleTier: mk } : {} };
        const phys = computeMachinePhysics(r, m, { ...cfg, ...patch }, false);
        tested++;
        if (!phys.valid || !(phys.craftsPerSec > 0) || !(phys.actualEUt > 0) || phys.actualEUt > supply.power) continue;
        if (line && ((phys.outputMultiplier ?? 1) !== (original.outputMultiplier ?? 1) || boosted.some((x) => !close(effectiveIngredientAmount(x, phys.chanceBoostTiers), effectiveIngredientAmount(x, original.chanceBoostTiers))))) continue;
        const needed = Math.max(1, Math.ceil(demand / phys.craftsPerSec - 1e-8));
        if (line?.noIncrease && demand / phys.craftsPerSec * phys.actualEUt > old.totalEUt * (1 + 1e-9) + 1e-7) continue;
        minCount = Math.min(minCount, needed);
        if (needed > count || exact && needed !== count) continue;
        const ph = limit > 1 ? parallelHatch(limit) : null;
        const choice = {
          patch,
          energy: supply.energy,
          limit,
          motor: mk,
          required: needed,
          parallel: ph ? ds.getResourceName("item", ph) : "\u65E0\u9700\u5E76\u884C\u4ED3",
          power: supply.power,
          tier: supply.tier,
          slots: supply.slots,
          changes: supply.changed + Number(limit !== cfg.parallelLimit) + Number(mk !== motor),
          peak: phys.actualEUt,
          speed: phys.craftsPerSec,
          average: demand / phys.craftsPerSec * phys.actualEUt
        };
        const key2 = [limit, choice.speed, choice.peak, phys.chanceBoostTiers, phys.outputMultiplier, phys.cwuPerSec].join("/");
        const prev = candidates.get(key2);
        if (!prev || order(choice, prev) < 0) candidates.set(key2, choice);
      }
    }
    for (const [i, h] of options.entries()) {
      registerEnergy([h]);
      if (rules.energyMax >= 2) for (let j = i; j < options.length; j++) registerEnergy([h, options[j]]);
    }
    if (line && rules.laserMax) {
      for (const h of laserOptions) register([], [{ id: h.id, count: 1 }]);
      if (canKeepLaser) register([], laserSlots);
    }
    for (const supply of supplies.values()) evaluate(supply);
    const choices = [], seen = /* @__PURE__ */ new Set();
    let checked = 0;
    for (const c of [...candidates.values()].sort(order)) {
      if (checked >= 64) break;
      if (seen.has(c.limit) || choices.some((x) => x.limit < c.limit && x.peak <= c.peak && x.changes <= c.changes)) continue;
      if (line && c.required === old.ceilMachineCount && c.average >= old.totalEUt - Math.max(1e-7, old.totalEUt * 1e-10) && (current.length || laserSlots.length || c.average > old.totalEUt + 1e-7)) break;
      const data = { ...cfg, ...c.patch };
      if (Object.keys(validParts(ds.catalog, m, data, r)).length) continue;
      const nodes = plan.nodes.map((n) => n.id === id ? { ...n, data } : n);
      const next = solveProductionPlan({ ...plan, nodes }, { recipesById: ds.recipesById, machinesById: ds.machinesById, getResourceName: (kind, key2) => ds.getResourceName(kind, key2) });
      checked++;
      const z = next.nodes[id];
      if (!z || !preservesLine(base, next) || z.ceilMachineCount !== c.required || z.ceilMachineCount > count || exact && z.ceilMachineCount !== count) continue;
      choices.push({ ...c, average: z.totalEUt, utilization: z.utilization, needed: z.ceilMachineCount, line: next.totalEUtConsumed });
      seen.add(c.limit);
      if (line || choices.length === 4) break;
    }
    return {
      choices,
      tested,
      checked,
      count,
      exact,
      demand,
      minCount,
      baseline: old.totalEUt,
      before: old.ceilMachineCount,
      basis: base.basis.detail,
      reason: choices.length ? "" : checked >= 64 ? "\u6574\u7EBF\u590D\u6838\u8FBE\u5230 64 \u7EC4\uFF0C\u5C1A\u672A\u627E\u5230\u4FDD\u6301\u5404\u5DE5\u5E8F\u6D41\u91CF\u7684\u7EC4\u5408" : Number.isFinite(minCount) && minCount > count ? "\u5F53\u524D\u79D1\u6280\u4E0A\u9650\u4E0B\u81F3\u5C11\u9700\u8981 " + minCount + " \u53F0\uFF0C\u8BF7\u63D0\u9AD8\u53F0\u6570\u6216\u79D1\u6280\u4E0A\u9650" : "\u6CA1\u6709\u4FDD\u6301\u6574\u7EBF\u4EA7\u91CF\u7684\u7EC4\u5408\uFF0C\u8BF7\u68C0\u67E5\u79D1\u6280\u4E0A\u9650\u3001\u7EF4\u62A4\u4ED3\u548C\u6279\u5904\u7406\u9650\u5236\uFF0C\u6216\u6539\u7528\u53F0\u6570\u4E0A\u9650"
    };
  }

  // core/engine/lineOptimizer.ts
  function solve2(plan, ds) {
    return solveProductionPlan(plan, {
      recipesById: ds.recipesById,
      machinesById: ds.machinesById,
      getResourceName: (kind, id) => ds.getResourceName(kind, id)
    });
  }
  function startLine(plan, ds, base, motors, missing, noIncrease = false) {
    if (base.solveMode !== "balance") throw Error("\u8BF7\u5207\u56DE\u914D\u5E73\u6A21\u5F0F\u540E\u518D\u4F18\u5316");
    if (base.basis.kind === "preview") throw Error("\u8BF7\u5148\u9501\u5B9A\u672B\u7AEF\u673A\u5668\u6EE1\u8F7D\u53F0\u6570\u6216\u8BBE\u7F6E\u4EA7\u91CF\u76EE\u6807");
    if (!preservesLine(base, base)) throw Error("\u539F\u65B9\u6848\u6709\u914D\u5E73\u7F3A\u53E3\u6216\u9501\u5B9A\u672A\u6EE1\u8DB3\uFF0C\u8BF7\u5148\u68C0\u67E5\u8BCA\u65AD");
    const machines = plan.nodes.filter((n) => n.data.nodeType === "machine");
    if (!machines.length) throw Error("\u5F53\u524D\u65B9\u6848\u6CA1\u6709\u673A\u5668");
    for (const n of machines) {
      if (n.data.nodeType !== "machine") continue;
      const z = base.nodes[n.id];
      if (!z || missing.has(n.data.recipeId)) throw Error("\u5F53\u524D\u65B9\u6848\u6709\u7F3A\u5931\u914D\u65B9\uFF0C\u8BF7\u5148\u68C0\u67E5\u8BCA\u65AD");
      if (n.data.pinnedCount != null && (!z.physics.valid || Math.abs(z.machineCount - n.data.pinnedCount) > 1e-6))
        throw Error("\u539F\u65B9\u6848\u7684\u6EE1\u8F7D\u9501\u5B9A\u672A\u6EE1\u8DB3");
    }
    const patches = /* @__PURE__ */ new Map();
    const rows = [];
    let current = plan, sol = base, tested = 0, checked = 0, done = false;
    function step() {
      if (done) throw Error("\u672C\u6B21\u8BD5\u7B97\u5DF2\u7ECF\u5B8C\u6210");
      const n = machines[rows.length], d = n.data;
      if (d.nodeType !== "machine") throw Error("\u5DE5\u5E8F\u72B6\u6001\u5DF2\u53D8\u5316");
      const z = base.nodes[n.id], m = ds.machinesById.get(d.machineId), recipe = ds.recipesById.get(d.recipeId);
      const linked = Object.keys(z.outputRates).filter((k) => k !== "power" && base.resources.some((x) => x.key === k && x.consumedPerSec > 0));
      const product = linked.length ? linked.map((k) => ds.getResourceName(k.startsWith("fluid:") ? "fluid" : "item", k.slice(k.indexOf(":") + 1))).join(" / ") : recipe?.io?.[0] ? ds.getResourceName("item", recipe.io[0].id) : recipe?.fo?.[0] ? ds.getResourceName("fluid", recipe.fo[0].id) : d.recipeId;
      const oldParts = ["energy", "laser"].flatMap((cat) => getConfiguredHatches(d, cat)).map((h) => ds.getResourceName("item", h.id) + (h.count > 1 ? " \xD7" + h.count : "")).join(" + ");
      const row = {
        id: n.id,
        name: d.customLabel || m?.n || d.machineId,
        product,
        reason: "",
        before: z.ceilMachineCount,
        after: z.ceilMachineCount,
        avgBefore: z.totalEUt,
        avgAfter: z.totalEUt,
        load: z.utilization,
        changed: false,
        pinned: d.pinnedCount != null,
        energy: "",
        parallel: "",
        upgrade: "",
        oldParts: (oldParts || "\u624B\u52A8\u4F9B\u7535") + " \xB7 \u5E76\u884C " + d.parallelLimit
      };
      if (row.pinned) row.reason = "\u6EE1\u8F7D\u9501\u5B9A\uFF0C\u5168\u90E8\u53C2\u6570\u4FDD\u7559";
      else if (!z.physics.valid) row.reason = "\u539F\u914D\u7F6E\u65E0\u6548\uFF0C\u4FDD\u7559\u5E76\u68C0\u67E5\u8BCA\u65AD";
      else if (!z.ceilMachineCount) row.reason = "\u672A\u53C2\u4E0E\u751F\u4EA7\uFF0C\u4FDD\u7559\u539F\u914D\u7F6E";
      else if (!z.physics.actualEUt || z.physics.generatedEUt) row.reason = "\u975E\u8017\u7535\u5DE5\u5E8F\uFF0C\u4FDD\u7559\u539F\u914D\u7F6E";
      else {
        let result;
        try {
          result = optimizeMachine(current, ds, sol, n.id, z.ceilMachineCount, false, { motors, noIncrease });
        } catch (err) {
          const msg = String(err.message);
          if (!["\u4EC5\u652F\u6301\u53EF\u8C03\u80FD\u6E90\u4ED3\u7684\u8017\u7535\u591A\u65B9\u5757\u673A\u5668", "\u8BF7\u5148\u4FEE\u6B63\u7EF4\u62A4\u4ED3\u914D\u7F6E"].includes(msg)) throw err;
          row.reason = msg;
        }
        if (result) {
          tested += result.tested;
          checked += result.checked;
          const best = result.choices[0];
          if (best) {
            const proposal = { ...current, nodes: current.nodes.map((x) => x.id === n.id ? { ...x, data: { ...d, ...best.patch } } : x) };
            const trial = solve2(proposal, ds);
            if (preservesLine(base, trial)) {
              current = proposal;
              sol = trial;
              patches.set(n.id, best.patch);
              row.changed = true;
              row.energy = best.energy;
              row.parallel = spaceModule(m) ? "\u52A8\u529B\u6A21\u5757 MK" + best.motor : best.parallel + " \xB7 " + best.limit;
              if (best.patch.moduleTier) row.upgrade = "\u52A8\u529B\u6A21\u5757 MK" + (d.moduleTier ?? 1) + " \u2192 MK" + best.motor;
              row.after = best.needed;
              row.reason = best.needed === 1 ? "\u5355\u53F0\u53EF\u6EE1\u8DB3\u4EA7\u91CF" : "\u53EF\u884C\u7EC4\u5408\u81F3\u5C11\u9700 " + best.needed + " \u53F0";
            } else row.reason = "\u8054\u5408\u914D\u5E73\u6539\u53D8\u4E86\u7269\u6599\u6D41\u91CF\uFF0C\u4FDD\u7559\u539F\u914D\u7F6E";
          } else if (result.checked >= 64) row.reason = "\u590D\u6838\u8FBE\u5230\u4E0A\u9650\uFF0C\u4FDD\u7559\u539F\u914D\u7F6E";
          else if (!Number.isFinite(result.minCount)) row.reason = "\u6CA1\u6709\u7B26\u5408\u6761\u4EF6\u7684\u4F9B\u7535\u7EC4\u5408\uFF0C\u4FDD\u7559\u539F\u914D\u7F6E";
          else row.reason = z.ceilMachineCount === 1 ? "\u5DF2\u4E3A 1 \u53F0\uFF0C\u672A\u627E\u5230\u66F4\u7701\u7535\u7684\u7EC4\u5408" : "\u672A\u627E\u5230\u53EF\u51CF\u53F0\u6216\u7701\u7535\u7684\u7EC4\u5408";
          if (row.after > 1 && spaceModule(m) && !motors) row.reason = "\u4FDD\u7559\u73B0\u6709\u52A8\u529B\u6A21\u5757\uFF0C\u4ECD\u9700 " + row.after + " \u53F0";
          if (row.after > 1 && noIncrease) row.reason = "\u9650\u5236\u5DE5\u5E8F\u8017\u7535\u4E0D\u589E\u52A0\uFF0C\u4ECD\u9700 " + row.after + " \u53F0";
        }
      }
      rows.push(row);
      if (rows.length < machines.length) return { done: false, finished: rows.length, total: machines.length, tested, name: row.name };
      if (noIncrease && sol.totalEUtConsumed > base.totalEUtConsumed * (1 + 1e-8) + 1e-6) throw Error("\u6574\u7EBF\u8017\u7535\u5347\u9AD8\uFF0C\u5DF2\u4FDD\u7559\u539F\u65B9\u6848");
      if (!preservesLine(base, sol)) throw Error("\u6574\u7EBF\u590D\u6838\u672A\u901A\u8FC7\uFF0C\u5DF2\u4FDD\u7559\u539F\u65B9\u6848");
      for (const r of rows) {
        const after = sol.nodes[r.id];
        if (after.ceilMachineCount !== r.after) throw Error("\u5DE5\u5E8F\u53F0\u6570\u53D1\u751F\u53D8\u5316\uFF0C\u8BF7\u590D\u6838\u8FDE\u7EBF");
        r.load = after.utilization;
        r.avgAfter = after.totalEUt;
      }
      done = true;
      return {
        done,
        rows,
        tested,
        checked,
        motors,
        noIncrease,
        changed: patches.size,
        basis: base.basis.detail,
        before: base.totalMachineCount,
        after: sol.totalMachineCount,
        avgBefore: base.totalEUtConsumed,
        avgAfter: sol.totalEUtConsumed,
        peakBefore: base.peakEUt,
        peakAfter: sol.peakEUt,
        single: rows.filter((r) => !r.pinned && r.after === 1).length,
        multi: rows.filter((r) => !r.pinned && r.after > 1).length,
        upgrades: rows.filter((r) => r.upgrade).length,
        raised: rows.filter((r) => r.avgAfter > r.avgBefore * 1.000001 + 1e-6).length
      };
    }
    return { step, total: machines.length, edits() {
      if (!done || !patches.size) throw Error("\u6682\u65E0\u53EF\u4EE5\u5E94\u7528\u7684\u6574\u7EBF\u63A8\u8350");
      return patches;
    } };
  }

  // core/entry.ts
  var lineJob;
  var optimization;
  var serial = 0;
  var readExpansion = createExpansionReader();
  var missingIds = /* @__PURE__ */ new Set();
  var worldCounts = /* @__PURE__ */ new Map();
  function resetWorldRecipes(ids2) {
    optimization = void 0;
    lineJob = void 0;
    missingIds = new Set(ids2);
    worldCounts.clear();
  }
  var mem = /* @__PURE__ */ new Map();
  var key = "gtl_planner_snapshot_v3";
  var lastSnapPlans;
  var lastSnapActive;
  var lastSnapStr = "";
  globalThis.localStorage = {
    getItem: (k) => mem.get(k),
    setItem: (k, v) => {
      mem.set(k, v);
      if (k === key) {
        lastSnapStr = v;
        lastSnapPlans = null;
        lastSnapActive = null;
      }
    }
  };
  function init(catalog, recipes, current, backup, kernel2) {
    installKernel(kernel2);
    resetWorldRecipes([]);
    readExpansion = createExpansionReader();
    mem.clear();
    lastSnapStr = "";
    lastSnapPlans = null;
    lastSnapActive = null;
    if (current) mem.set(key, current);
    if (backup) mem.set(key + "_previous", backup);
    const payload = [catalog, recipes];
    globalThis.fetch = () => ({ ok: true, json: () => JSON.parse(payload.shift()) });
    usePlannerStore.getState().init();
  }
  var active = () => {
    const s = usePlannerStore.getState();
    return s.plans.find((p) => p.id === s.activePlanId);
  };
  var split = (k) => [k.split(":")[0], k.slice(k.indexOf(":") + 1)];
  function snapshot() {
    const s = usePlannerStore.getState();
    if (s.plans === lastSnapPlans && s.activePlanId === lastSnapActive && lastSnapStr) return lastSnapStr;
    const cached = mem.get(key);
    if (cached && lastSnapStr === cached && lastSnapPlans === null) {
      lastSnapPlans = s.plans;
      lastSnapActive = s.activePlanId;
      return cached;
    }
    lastSnapStr = JSON.stringify({ plans: s.plans, activeId: s.activePlanId });
    lastSnapPlans = s.plans;
    lastSnapActive = s.activePlanId;
    return lastSnapStr;
  }
  function planItemIds(p, ds) {
    const set = /* @__PURE__ */ new Set();
    if (!p) return set;
    for (const n of p.nodes) {
      const d = n.data;
      if (d.nodeType === "machine") {
        const r = resolveInputs(ds.recipesById.get(d.recipeId), d);
        if (!r) continue;
        for (const x of r.ii || []) set.add(x.id);
        for (const x of r.io || []) set.add(x.id);
      } else if (d.nodeType === "utility" && d.resourceKind === "item" && d.resourceId) {
        set.add(d.resourceId);
      }
    }
    for (const t of p.targets || []) {
      if (t.kind === "item" && t.resourceId) set.add(t.resourceId);
    }
    return set;
  }
  function buildAltOptions(alts, ds, planItems) {
    return alts.map((id) => ({
      id,
      name: ds.getResourceName("item", id),
      inPlan: planItems.has(id),
      hasRecipe: (ds.recipesByOutput.get("item:" + id)?.length ?? 0) > 0
    }));
  }
  function view() {
    const s = usePlannerStore.getState(), p = active(), ds = s.dataset, sol = s.solveResult;
    if (!p) throw Error(s.loadError || "\u6570\u636E\u4ECD\u5728\u52A0\u8F7D");
    const planItems = planItemIds(p, ds);
    const name = (k) => ds.getResourceName(...split(k));
    const names = {}, detail = {}, bom = {};
    const bomItemMap = /* @__PURE__ */ new Map();
    const addBomItem = (category, id, count) => {
      if (!id || count <= 0) return;
      const key2 = category + "|" + id;
      const prev = bomItemMap.get(key2);
      if (prev) prev.count += count;
      else bomItemMap.set(key2, { id, name: ds.getResourceName("item", id), count, category });
    };
    for (const row of sol.resources) names[row.key] = name(row.key);
    for (const n of p.nodes) {
      const d = n.data, z = sol.nodes[n.id], input = [], output = [];
      const info = detail[n.id] = { input, output };
      const port = (a, k) => {
        if (!a.includes(k)) a.push(k);
        names[k] = k === "power" ? "\u7535\u529B" : name(k);
      };
      if (d.nodeType === "utility") {
        port(["generator", "source"].includes(d.utilityKind) ? output : input, d.resourceKind === "power" ? "power" : d.resourceKind + ":" + d.resourceId);
        info.name = d.label || { source: "\u4F9B\u5E94\u6E90", sink: "\u6EA2\u51FA\u9500\u6BC1", target: "\u4EA7\u51FA\u76EE\u6807", generator: "\u53D1\u7535" }[d.utilityKind];
        continue;
      }
      if (d.nodeType === "note") {
        info.name = d.title;
        continue;
      }
      const r = resolveInputs(ds.recipesById.get(d.recipeId), d), m = ds.machinesById.get(d.machineId);
      info.name = d.customLabel || m?.n || d.machineId;
      const rules = hatchRules(m, r);
      const hc = getHatchCatalog(ds.catalog);
      info.parallel = !!m?.supportsParallelHatch && !!structures[m.id]?.[5];
      info.recipeTier = rules.recipeTier;
      info.energyMax = rules.energyMax && hc.energy.some((h) => rules.allows(h)) ? rules.energyMax : 0;
      info.laserMax = rules.laserMax && hc.laser.some((h) => rules.allows(h)) ? rules.laserMax : 0;
      info.maintenanceMax = rules.maintenanceMax && hc.maintenance.some((h) => rules.allows(h)) ? 1 : 0;
      info.environment = rules.env;
      const invalid = validParts(ds.catalog, m, d, r);
      info.invalidHatches = Object.keys(invalid).length > 0;
      const eSlots = getConfiguredHatches(d, "energy"), lSlots = getConfiguredHatches(d, "laser");
      const eLinked = getLinkedHatches(d, "energy"), lLinked = getLinkedHatches(d, "laser");
      info.energySync = eSlots.length > 0 && sameHatchSlots(eLinked, eSlots);
      info.laserSync = lSlots.length > 0 && sameHatchSlots(lLinked, lSlots);
      const mapSlotsInfo = (slots) => slots.map((sl) => {
        const hname = ds.getResourceName("item", sl.id);
        const opt = parseHatchOption(sl.id, hname);
        return {
          id: sl.id,
          name: hname,
          count: sl.count,
          tier: opt?.tier ?? 0,
          tierName: opt?.tierName ?? "",
          amps: opt?.amps ?? 0,
          eut: opt ? (VOLTAGE_TIERS[opt.tier]?.voltage ?? 0) * opt.amps : 0,
          wireless: !!opt?.wireless
        };
      });
      info.energySlots = mapSlotsInfo(eSlots);
      info.laserSlots = mapSlotsInfo(lSlots);
      info.energyTotalCount = eSlots.reduce((acc, x) => acc + x.count, 0);
      info.laserTotalCount = lSlots.reduce((acc, x) => acc + x.count, 0);
      info.energyTotalEUt = info.energySlots.reduce((acc, x) => acc + x.eut * x.count, 0);
      info.laserTotalEUt = info.laserSlots.reduce((acc, x) => acc + x.eut * x.count, 0);
      info.maintenanceDurationMultiplier = d.maintenanceDurationMultiplier ?? 1;
      info.maintenanceConfigurable = isConfigurableMaintenance(d.maintenanceHatchId);
      info.fixed = fixedTier(m);
      info.multi = !!m?.multi;
      info.supportsLaser = !!m && laser(m);
      info.supportsCoil = !!m?.supportsCoil;
      info.spaceModule = spaceModule(m);
      info.advSpaceModule = advSpaceModule(m);
      info.circuit = r.cir;
      const coilObj = GTL_COILS[d.coilIndex] ?? GTL_COILS[0];
      if (m?.supportsCoil && coilObj) {
        info.coilItemId = coilObj.itemId;
        info.coilName = coilObj.name;
        info.coilTemp = coilObj.temperature;
        info.defaultCoilCount = defaultCoilCount(m);
      }
      if (d.energyHatchId) {
        info.energyHatchName = ds.getResourceName("item", d.energyHatchId);
        const eh = parseHatchOption(d.energyHatchId, info.energyHatchName);
        if (eh) {
          info.energyHatchTierName = eh.tierName;
          info.energyHatchAmps = eh.amps;
          info.energyHatchEUt = (VOLTAGE_TIERS[eh.tier]?.voltage ?? 0) * eh.amps;
          info.energyHatchWireless = eh.wireless;
        }
      }
      if (d.laserHatchId) {
        info.laserHatchName = ds.getResourceName("item", d.laserHatchId);
        const lh = parseHatchOption(d.laserHatchId, info.laserHatchName);
        if (lh) {
          info.laserHatchTierName = lh.tierName;
          info.laserHatchAmps = lh.amps;
          info.laserHatchEUt = (VOLTAGE_TIERS[lh.tier]?.voltage ?? 0) * lh.amps;
          info.laserHatchWireless = lh.wireless;
        }
      }
      if (d.maintenanceHatchId) info.maintenanceHatchName = ds.getResourceName("item", d.maintenanceHatchId);
      info.recipeTypeId = r.t;
      info.recipeTypeName = ds.getRecipeTypeName(r.t);
      if (info.parallel && d.parallelLimit > 1) {
        const phId = parallelHatch(d.parallelLimit);
        if (phId && ds.catalog.items[phId]) {
          info.parallelHatchId = phId;
          info.parallelHatchName = ds.getResourceName("item", phId);
        }
      }
      info.tools = [];
      info.alternatives = [];
      for (const [a, kind, ings] of [[input, "item", r.ii], [input, "fluid", r.fi], [output, "item", r.io], [output, "fluid", r.fo]]) {
        (ings || []).forEach((i, index) => {
          const k = kind + ":" + i.id;
          if (i.ch === 0) {
            info.tools.push(name(k));
          } else port(a, k);
          if (i.alts?.length && ings === r.ii) info.alternatives.push({ index, key: k, tag: i.tag || "", options: buildAltOptions(i.alts, ds, planItems) });
        });
      }
      for (const k in z?.inputRates) port(input, k);
      for (const k in z?.outputRates) port(output, k);
      port(r.eup && !r.eu ? output : input, "power");
      const label = [m?.n || d.machineId, VOLTAGE_TIERS[d.voltageTier]?.name, d.amps + "A", "\u5E76\u884C " + d.parallelLimit, m?.supportsCoil ? GTL_COILS[d.coilIndex]?.name : ""].join("  ");
      if (z?.ceilMachineCount) {
        bom[label] = (bom[label] || 0) + z.ceilMachineCount;
        addBomItem("machine", d.machineId, z.ceilMachineCount);
        if (m?.multi) {
          const ph = info.parallel && d.parallelLimit > 1 ? parallelHatch(d.parallelLimit) : null;
          if (ph && ds.catalog.items[ph]) addBomItem("parallel", ph, z.ceilMachineCount);
          if (invalid.energyHatchId !== null) for (const sl of eSlots) addBomItem("energy", sl.id, z.ceilMachineCount * sl.count);
          if (invalid.laserHatchId !== null) for (const sl of lSlots) addBomItem("laser", sl.id, z.ceilMachineCount * sl.count);
          if (invalid.maintenanceHatchId !== null && d.maintenanceHatchId && (d.maintenanceHatchCount ?? 0) > 0) addBomItem("maintenance", d.maintenanceHatchId, z.ceilMachineCount * d.maintenanceHatchCount);
          if (m.supportsCoil && (d.coilCount ?? 0) > 0 && coilObj) addBomItem("coil", coilObj.itemId, z.ceilMachineCount * d.coilCount);
        }
      }
    }
    const catOrder = { machine: 0, energy: 1, laser: 2, maintenance: 3, coil: 4, parallel: 5 };
    const bomItems = [...bomItemMap.values()].sort((a, b) => (catOrder[a.category] ?? 9) - (catOrder[b.category] ?? 9) || b.count - a.count || (a.id < b.id ? -1 : 1));
    const rawExp = readExpansion(
      p,
      ds,
      s.expansionPreview && s.expansionPreview.planId === p.id ? s.expansionPreview : null,
      { candidateFilter: s.expansionFilter, focusNodeId: s.expansionFocusNodeId, operatingView: s.expansionOperatingView }
    );
    if (rawExp) {
      rawExp.candidates = rawExp.candidates.map(({ nodeConfigPatches, nodeExpandedCounts, ...card }) => card);
    }
    return {
      plan: p,
      solve: sol,
      expansion: rawExp,
      detail,
      names,
      bom,
      bomItems,
      notice: s.storageNotice,
      plans: s.plans.map((x) => ({ id: x.id, name: x.name, size: x.nodes.length })),
      tiers: VOLTAGE_TIERS.map((v) => v.name),
      coils: GTL_COILS.map((c) => c.name + " " + c.temperature + "K"),
      amps: AMP_PRESETS,
      parallel: PARALLEL_PRESETS
    };
  }
  function dispatch(op, a) {
    const s = usePlannerStore.getState(), p = active(), ds = s.dataset;
    if (op === "view") return view();
    if (op === "startLine") {
      lineJob = void 0;
      optimization = void 0;
      if (s.expansionPreview) throw Error("\u8BF7\u5148\u53D6\u6D88\u6269\u4EA7\u9884\u89C8\uFF0C\u518D\u4F18\u5316\u539F\u65B9\u6848");
      const job = startLine(p, ds, s.solveResult, a[0] !== false, missingIds, a[1] === true);
      lineJob = { plan: p, token: ++serial, job };
      return { token: serial, total: job.total, finished: 0, done: false };
    }
    if (op === "stepLine" || op === "applyLine") {
      if (!lineJob || lineJob.plan !== p || lineJob.token !== a[0] || s.expansionPreview)
        throw Error("\u65B9\u6848\u6216\u914D\u65B9\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u4F18\u5316\u6574\u7EBF");
      if (op === "stepLine") return { token: lineJob.token, ...lineJob.job.step() };
      const patches = lineJob.job.edits();
      lineJob = void 0;
      s.applyHatches(patches);
      return view();
    }
    if (op === "optimizeMachine") {
      lineJob = void 0;
      optimization = void 0;
      if (s.expansionPreview) throw Error("\u8BF7\u5148\u53D6\u6D88\u6269\u4EA7\u9884\u89C8\uFF0C\u518D\u4F18\u5316\u539F\u65B9\u6848");
      const [id, count, exact] = a;
      const node = p.nodes.find((n) => n.id === id);
      if (missingIds.has(node?.data.recipeId)) throw Error("\u5F53\u524D\u4E16\u754C\u672A\u52A0\u8F7D\u6B64\u914D\u65B9");
      const result = optimizeMachine(p, ds, s.solveResult, id, count, !!exact);
      optimization = { plan: p, id, token: ++serial, result };
      return { ...result, token: serial, choices: result.choices.map(({ patch, ...info }) => info) };
    }
    if (op === "applyOptimization") {
      const [token, index] = a;
      if (!optimization || optimization.plan !== p || optimization.token !== token || s.expansionPreview || !Number.isInteger(index) || !optimization.result.choices[index]) throw Error("\u65B9\u6848\u6216\u914D\u65B9\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u4F18\u5316");
      const { id, result } = optimization;
      optimization = void 0;
      s.updateMachineConfig(id, result.choices[index].patch);
      return view();
    }
    if (op === "worldRecipes") {
      resetWorldRecipes(a[0].filter((id) => ds.recipesById.has(id)));
      const addedTags = a[1] && typeof a[1] === "object" ? ds.applyLiveTags(a[1]) : 0;
      if (addedTags > 0) worldCounts.clear();
      return { missing: missingIds.size, addedTags };
    }
    if (op === "recipeAlts") {
      const r = ds.recipesById.get(a[0]);
      const idx = Number(a[1]);
      const ing = r?.ii?.[idx];
      if (!r || !ing || !ing.alts?.length) return { recipeId: a[0], index: idx, tag: "", currentId: ing?.id || "", options: [] };
      const planItems = planItemIds(p, ds);
      return { recipeId: r.id, index: idx, tag: ing.tag || "", currentId: ing.id, options: buildAltOptions(ing.alts, ds, planItems) };
    }
    if (op === "search") {
      const kind = a[1] === "item" || a[1] === "fluid" ? a[1] : "all";
      const { total, page, rows } = ds.searchPage(a[0], kind, a[2] ?? 0, Math.min(300, a[3] ?? 300));
      return { total, page, rows: rows.map((e) => {
        const key2 = e.kind + ":" + e.id;
        const card = { key: key2, name: e.name, formula: e.formula, make: e.recipeCount, use: e.usageCount };
        if (!missingIds.size) return card;
        let counts = worldCounts.get(key2);
        if (!counts) {
          const count = (rs) => rs.reduce((n, r) => n + (missingIds.has(r.id) ? 0 : 1), 0);
          const make = count(ds.getRecipesProducing(e.kind, e.id));
          const use = count(ds.getRecipesUsing(e.kind, e.id));
          counts = { make, use, hidden: e.recipeCount + e.usageCount - make - use };
          worldCounts.set(key2, counts);
        }
        return counts.hidden ? { ...card, ...counts } : card;
      }) };
    }
    if (op === "recipeIndex" || op === "recipes" || op === "recipePage" || op === "recipeDetail") {
      const full = op === "recipeDetail";
      const [kind, id] = split(a[0]);
      const source = full ? [ds.recipesById.get(a[1])] : op === "recipePage" ? a[1].slice(0, 64).map((rid) => ds.recipesById.get(rid)) : a[1] ? ds.getRecipesUsing(kind, id) : ds.getRecipesProducing(kind, id);
      const rs = missingIds.size ? source.filter((r) => r && !missingIds.has(r.id)) : source;
      if (op === "recipeIndex" && rs.length > Math.min(64, a[2] ?? 0)) {
        const types = /* @__PURE__ */ new Map();
        const rows = rs.map((r) => {
          if (!types.has(r.t)) types.set(r.t, { name: ds.getRecipeTypeName(r.t), machineId: ds.getDefaultMachineForRecipe(r, p.maxTier)?.id || "" });
          return [r.id, r.t];
        });
        return { resourceName: ds.getResourceName(kind, id), types: Object.fromEntries(types), rows };
      }
      const extra = (x) => full ? { boost: x.b, tag: x.tag, alternatives: x.alts?.map((id2) => ds.getResourceName("item", id2)) } : {};
      const mapSlots = (items, fluids, isInput) => [
        ...(items || []).map((x, idx) => {
          const effId = isInput && kind === "item" && x.alts?.includes(id) ? id : x.id;
          return { key: "item:" + effId, name: ds.getResourceName("item", effId), amount: x.n, fluid: false, chance: x.ch ?? 1e4, catalyst: x.ch === 0, ...isInput && x.alts && x.alts.length > 1 ? { slotIndex: idx, altCount: x.alts.length, tag: x.tag || "" } : void 0, ...full ? extra(x) : void 0 };
        }),
        ...(fluids || []).map((x) => ({ key: "fluid:" + x.id, name: ds.getResourceName("fluid", x.id), amount: x.n, fluid: true, chance: x.ch ?? 1e4, catalyst: x.ch === 0, ...full ? extra(x) : void 0 }))
      ];
      return {
        resourceName: ds.getResourceName(kind, id),
        rows: rs.map((r) => {
          const list = (i, f) => [...(i || []).map((x) => ds.getResourceName("item", x.id) + "\xD7" + x.n), ...(f || []).map((x) => ds.getResourceName("fluid", x.id) + " " + x.n + "L")].join(" + ");
          const defM = ds.getDefaultMachineForRecipe(r, p.maxTier);
          const pwr = r.eu || r.eup || 0;
          return {
            id: r.id,
            ...full ? { cwu: r.cwu, conditions: r.cond?.map((c) => c.tip), data: r.data } : void 0,
            typeId: r.t,
            machineId: defM?.id || "",
            name: ds.getRecipeTypeName(r.t),
            tierName: VOLTAGE_TIERS[getTierForVoltage(pwr)]?.name || "ULV",
            eu: r.eu || -r.eup || 0,
            t: r.d,
            cir: r.cir,
            io: list(r.ii, r.fi) + " \u2192 " + list(r.io, r.fo),
            inputs: mapSlots(r.ii, r.fi, true),
            outputs: mapSlots(r.io, r.fo, false)
          };
        })
      };
    }
    if (op === "machines") return { rows: ds.candidates(ds.recipesById.get(a[0]), p.maxTier).map((m) => ({ name: m.n, id: m.id, multi: !!m.multi, tier: m.tier, tierName: VOLTAGE_TIERS[m.tier]?.name || "" })) };
    if (op === "hatches") {
      const cat = a[0], tierFilter = a[1], allowLower = !!a[3];
      const hc = getHatchCatalog(ds.catalog);
      const list = cat === "energy" ? hc.energy : cat === "laser" ? hc.laser : hc.maintenance;
      const node = a[2] && p.nodes.find((n) => n.id === a[2]);
      if (a[2] && !node) throw Error("\u8282\u70B9\u5DF2\u79FB\u9664");
      const rules = node && hatchRules(ds.machinesById.get(node.data.machineId), ds.recipesById.get(node.data.recipeId));
      const filtered = list.filter((h) => (!rules || (allowLower && cat !== "maintenance" ? rules.allowsPart(h) : rules.allows(h))) && (typeof tierFilter !== "number" || cat === "maintenance" || h.tier === tierFilter));
      return { rows: filtered.map((h) => ({ ...h, eut: cat === "maintenance" ? 0 : (VOLTAGE_TIERS[h.tier]?.voltage ?? 0) * h.amps })) };
    }
    if (op === "coils") {
      const node = p.nodes.find((n) => n.id === a[0]);
      if (!node || node.data.nodeType !== "machine") throw Error("\u65E0\u6548\u7684\u673A\u5668\u8282\u70B9");
      const cfg = node.data;
      const r = resolveInputs(ds.recipesById.get(cfg.recipeId), cfg);
      const m = ds.machinesById.get(cfg.machineId);
      const curPhys = r ? computeMachinePhysics(r, m, cfg) : null;
      const rows = GTL_COILS.map((c) => {
        const ph = r ? computeMachinePhysics(r, m, { ...cfg, coilIndex: c.index }) : null;
        const speedPct = curPhys?.valid && curPhys.craftsPerSec > 0 && ph?.valid ? Math.round((ph.craftsPerSec / curPhys.craftsPerSec - 1) * 100) : 0;
        const euPct = curPhys?.valid && curPhys.actualEUt > 0 && ph?.valid ? Math.round((ph.actualEUt / curPhys.actualEUt - 1) * 100) : 0;
        return {
          index: c.index,
          itemId: c.itemId,
          name: c.name,
          temperature: c.temperature,
          valid: !!ph?.valid,
          error: ph?.error || "",
          actualDuration: ph?.actualDuration ?? 0,
          actualEUt: ph?.actualEUt ?? 0,
          totalParallel: ph?.totalParallel ?? 1,
          craftsPerSec: ph?.craftsPerSec ?? 0,
          speedPct,
          euPct,
          current: c.index === cfg.coilIndex
        };
      });
      return { rows, defaultCoilCount: defaultCoilCount(m) };
    }
    if (op === "export") return { text: s.exportActivePlanJson() };
    if (op === "setCoil") {
      const [nodeId, coilIndex, coilCount] = a;
      const node = p.nodes.find((n) => n.id === nodeId);
      if (!node || node.data.nodeType !== "machine") throw Error("\u65E0\u6548\u7684\u673A\u5668\u8282\u70B9");
      const patch = { coilIndex: Math.max(0, Math.min(GTL_COILS.length - 1, Number(coilIndex) || 0)) };
      if (coilCount !== void 0 && coilCount !== null) patch.coilCount = Math.max(0, Math.min(65536, Math.floor(Number(coilCount) || 0)));
      s.updateMachineConfig(nodeId, patch);
    } else if (op === "setHatch") {
      const [nodeId, cat, hatchId, count, syncPower] = a;
      const node = p.nodes.find((n) => n.id === nodeId);
      if (!node || node.data.nodeType !== "machine") throw Error("\u65E0\u6548\u7684\u673A\u5668\u8282\u70B9");
      const m = ds.machinesById.get(node.data.machineId);
      if (!["energy", "laser", "maintenance"].includes(cat)) throw Error("\u672A\u77E5\u4ED3\u5BA4\u7C7B\u578B");
      const rules = hatchRules(m, ds.recipesById.get(node.data.recipeId));
      const opt = getHatchCatalog(ds.catalog).byId.get(hatchId);
      if (!Number.isInteger(count) || count < 0 || count > 0 && (!opt || opt.category !== cat || !rules.allows(opt, count))) throw Error("\u4ED3\u5BA4\u578B\u53F7\u3001\u6570\u91CF\u6216\u7535\u538B\u4E0D\u7B26\u5408\u7ED3\u6784\u548C\u914D\u65B9\u8981\u6C42");
      const patch = cat === "maintenance" ? { maintenanceHatchId: count ? hatchId : null, maintenanceHatchCount: count } : buildHatchPatch(cat, count > 0 ? [{ id: hatchId, count }] : []);
      if ((cat === "energy" || cat === "laser") && !fixedTier(m)) {
        const d = node.data;
        const hadLinked = getLinkedHatches(d, cat).length > 0;
        if (syncPower && count > 0 || !count && hadLinked) {
          patch.energyLinked = d.energyLinked ?? null;
          patch.energyLinkedHatches = d.energyLinkedHatches ?? null;
          patch.laserLinked = d.laserLinked ?? null;
          patch.laserLinkedHatches = d.laserLinkedHatches ?? null;
          Object.assign(patch, buildLinkedPatch(cat, syncPower && count > 0 ? [{ id: hatchId, count }] : null));
          const supply = linkedPower({ ...d, ...patch });
          if (supply) Object.assign(patch, { voltageTier: supply.tier, amps: supply.amps, hatchCount: supply.count });
          else if (!count) patch.hatchCount = 1;
        }
      }
      s.updateMachineConfig(nodeId, patch);
    } else if (op === "setHatchSlots") {
      const [nodeId, cat, rawSlots, syncPower, explicitUnsync] = a;
      const node = p.nodes.find((n) => n.id === nodeId);
      if (!node || node.data.nodeType !== "machine") throw Error("\u65E0\u6548\u7684\u673A\u5668\u8282\u70B9");
      const m = ds.machinesById.get(node.data.machineId);
      if (cat !== "energy" && cat !== "laser") throw Error("\u4EC5\u80FD\u6E90\u4ED3\u4E0E\u6FC0\u5149\u9776\u4ED3\u652F\u6301\u591A\u4ED3\u4F4D\u914D\u7F6E");
      if (!Array.isArray(rawSlots)) throw Error("\u4ED3\u5BA4\u5217\u8868\u65E0\u6548");
      const hc = getHatchCatalog(ds.catalog);
      const rules = hatchRules(m, ds.recipesById.get(node.data.recipeId));
      const items = [];
      const cleanSlots = [];
      for (const entry of rawSlots) {
        if (!entry || typeof entry.id !== "string" || !entry.id) continue;
        const count = Number(entry.count);
        if (!Number.isInteger(count) || count < 1) throw Error("\u4ED3\u5BA4\u6570\u91CF\u5FC5\u987B\u4E3A\u6B63\u6574\u6570");
        const opt = hc.byId.get(entry.id);
        if (!opt || opt.category !== cat) throw Error("\u4ED3\u5BA4\u578B\u53F7\u65E0\u6548\uFF1A" + entry.id);
        items.push({ opt, count });
        cleanSlots.push({ id: entry.id, count });
      }
      if (!rules.allowsSet(cat, items))
        throw Error("\u6240\u9009\u4ED3\u5BA4\u7EC4\u5408\u4E0D\u7B26\u5408\u7ED3\u6784\u4E0A\u9650\u6216\u914D\u65B9\u6700\u4F4E\u7535\u538B\u8981\u6C42");
      const patch = buildHatchPatch(cat, cleanSlots);
      if (!fixedTier(m)) {
        const d = node.data;
        const hadLinked = getLinkedHatches(d, cat).length > 0;
        if (syncPower && cleanSlots.length > 0 || !cleanSlots.length && hadLinked || explicitUnsync && !syncPower && hadLinked) {
          patch.energyLinked = d.energyLinked ?? null;
          patch.energyLinkedHatches = d.energyLinkedHatches ?? null;
          patch.laserLinked = d.laserLinked ?? null;
          patch.laserLinkedHatches = d.laserLinkedHatches ?? null;
          Object.assign(patch, buildLinkedPatch(cat, syncPower && cleanSlots.length > 0 ? cleanSlots : null));
          const supply = linkedPower({ ...d, ...patch });
          if (supply) Object.assign(patch, { voltageTier: supply.tier, amps: supply.amps, hatchCount: supply.count });
          else if (!cleanSlots.length) patch.hatchCount = 1;
        }
      }
      s.updateMachineConfig(nodeId, patch);
    } else if (op === "setMaintenanceDuration") {
      const [nodeId, rawMul] = a;
      const node = p.nodes.find((n) => n.id === nodeId);
      if (!node || node.data.nodeType !== "machine") throw Error("\u65E0\u6548\u7684\u673A\u5668\u8282\u70B9");
      if (rawMul == null) {
        s.updateMachineConfig(nodeId, { maintenanceDurationMultiplier: void 0 });
      } else {
        const n = Number(rawMul);
        if (!Number.isFinite(n) || n < 0.01 || n > 15) throw Error("\u7EF4\u62A4\u4ED3\u5904\u7406\u8017\u65F6\u500D\u7387\u987B\u5728 0.01 ~ 15 \u4E4B\u95F4");
        const rounded = Math.round(n * 1e4) / 1e4;
        s.updateMachineConfig(nodeId, { maintenanceDurationMultiplier: Math.abs(rounded - 1) < 1e-6 ? void 0 : rounded });
      }
    } else if (op === "autoFillHatches") {
      const targetId = a[0];
      const liveCoils = a[1] && typeof a[1] === "object" ? a[1] : {};
      const patches = /* @__PURE__ */ new Map();
      for (const n of p.nodes) {
        if (n.data.nodeType !== "machine") continue;
        if (targetId && n.id !== targetId) continue;
        const m = ds.machinesById.get(n.data.machineId);
        if (!m?.multi) continue;
        const hasAny = getConfiguredHatches(n.data, "energy").length > 0 || getConfiguredHatches(n.data, "laser").length > 0 || (n.data.maintenanceHatchCount ?? 0) > 0;
        const needsCoil = m.supportsCoil && !(n.data.coilCount && n.data.coilCount > 0);
        if (!targetId && hasAny && !needsCoil) continue;
        const liveCnt = Number(liveCoils[n.data.machineId] || 0);
        if (!targetId && hasAny && needsCoil) {
          const cnt = liveCnt > 0 ? liveCnt : defaultCoilCount(m);
          if (cnt > 0) patches.set(n.id, { coilCount: cnt });
          continue;
        }
        const patch = suggestDefaultHatches(ds.catalog, m, n.data, liveCnt, ds.recipesById.get(n.data.recipeId));
        const invalid = validParts(ds.catalog, m, n.data, ds.recipesById.get(n.data.recipeId));
        if (invalid.energyHatchId === null || invalid.laserHatchId === null) {
          patch.energyLinked = null;
          patch.energyLinkedHatches = null;
          patch.laserLinked = null;
          patch.laserLinkedHatches = null;
        } else if (n.data.energyLinked || n.data.energyLinkedHatches?.length || n.data.laserLinked || n.data.laserLinkedHatches?.length) {
          for (const k of ["energyHatchId", "energyHatchCount", "energyHatches", "laserHatchId", "laserHatchCount", "laserHatches"]) delete patch[k];
        }
        if (Object.keys(patch).length) patches.set(n.id, patch);
      }
      if (patches.size) s.applyHatches(patches);
    } else if (op === "add") {
      const r = ds.recipesById.get(a[0]);
      if (!r) throw Error("\u5F53\u524D GTL \u6570\u636E\u5E93\u672A\u6536\u5F55\u6B64\u914D\u65B9\uFF1A" + a[0]);
      s.addRecipeNode(r, a[1] || {});
    } else if (op === "import") {
      const data = JSON.parse(a[0]);
      if (!Array.isArray(data.nodes) || data.nodes.length > 600 || data.edges?.length > 4e3) throw Error("\u65B9\u6848\u65E0\u6548\u6216\u8D85\u8FC7 600 \u8282\u70B9 / 4000 \u6761\u8FDE\u7EBF");
      for (const n of data.nodes) if (Math.abs(n.position?.x) > 1e6 || Math.abs(n.position?.y) > 1e6 || ["__proto__", "constructor", "prototype"].includes(n.id)) throw Error("\u8282\u70B9\u4F4D\u7F6E\u6216\u6807\u8BC6\u65E0\u6548");
      const res = s.importPlanJson(a[0]);
      if (!res.ok) throw Error(res.error);
    } else if (op === "move") {
      for (const n of a[0]) if (!Number.isFinite(n?.position?.x) || !Number.isFinite(n?.position?.y) || Math.abs(n.position.x) > 1e6 || Math.abs(n.position.y) > 1e6) throw Error("\u8282\u70B9\u4F4D\u7F6E\u65E0\u6548");
      s.onNodesChange(a[0].map((n) => ({ ...n, type: "position", dragging: false })));
      return view();
    } else if (op === "removeNodes") s.onNodesChange(a[0].map((id) => ({ type: "remove", id })));
    else if (op === "supply") s.options({ supply: { ...p.supply, [a[0]]: a[1] } });
    else if (op === "setExpansionConfirmReuse" && s.expansionPreview) {
      s.setExpansionConfirmReuse(!!a[0]);
      return view();
    } else if (["openExpansionPreview", "closeExpansionPreview", "setPreviewTarget", "setPreviewBuiltCount", "fillPreviewBuiltCounts", "selectExpansionCandidate", "setExpansionFilter", "setExpansionFocusNode", "setExpansionOperatingView"].includes(op)) {
      s[op](...a);
      return view();
    } else if (["setAllMachinesCollapsed", "renamePlan", "switchPlan"].includes(op)) {
      s[op](...a);
      return view();
    } else if (["autoWireAll", "autoArrange", "options", "setSolveMode", "fillBuiltFromSolved", "clearBuiltCounts", "setExpansionConfirmReuse", "saveExpansionAsNewPlan", "confirmExpansionBuilt", "undo", "redo", "createPlan", "duplicatePlan", "deletePlan", "loadPresetPlan", "addStickyNote", "addUtilityNode", "deleteNode", "deleteEdge", "onConnect", "updateMachineConfig", "updateNodeData", "setTargetRate", "toggleVoidResource", "removeTarget"].includes(op)) s[op](...a);
    else throw Error("\u672A\u77E5\u64CD\u4F5C");
    if (op !== "import") {
      const cur = active(), prevEdges = cur?.edges;
      validatePlan(cur, ds);
      if (cur && cur.edges !== prevEdges) {
        lastSnapStr = "";
        lastSnapPlans = null;
      }
    }
    return view();
  }
  function call(str) {
    const [op, ...args] = JSON.parse(str), before = usePlannerStore.getState(), prevMem = mem.get(key), prevBak = mem.get(key + "_previous");
    try {
      return JSON.stringify(dispatch(op, args));
    } catch (e) {
      usePlannerStore.setState(before);
      if (prevMem === void 0) mem.delete(key);
      else mem.set(key, prevMem);
      if (prevBak === void 0) mem.delete(key + "_previous");
      else mem.set(key + "_previous", prevBak);
      lastSnapStr = "";
      lastSnapPlans = null;
      lastSnapActive = null;
      return JSON.stringify({ error: e.message || String(e) });
    }
  }
  return __toCommonJS(entry_exports);
})();
