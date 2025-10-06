sap.ui.define([
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel"
], function (MessageToast, JSONModel) {
    "use strict";

    return {
        /* ---------------------------------------------------------- */
        /* Initialization                                              */
        /* ---------------------------------------------------------- */
        _initializeModels: function () {
            const appViewData = { order: 0 };
            const createData = {
                Name: "",
                Description: "",
                Category: "",
                Price: "",
                Stock: "",
                supplier_ID: ""
            };
            const supplierCreateData = {
                name: "",
                description: "",
                address: "",
                email: "",
                tel: ""
            };

            this.getView().setModel(new JSONModel(appViewData), "appView");
            this.getView().setModel(new JSONModel(createData), "createModel");
            this.getView().setModel(new JSONModel(supplierCreateData), "supplierCreateModel");
        },

        _initializeFlexibleColumnLayout: function () {
            const p = this.byId("productsFlexLayout");
            const s = this.byId("suppliersFlexLayout");
            if (p) {
                p.setLayout("OneColumn");
            }
            if (s) {
                s.setLayout("OneColumn");
            }
        },

        _setInitialNavigation: function () {
            const oSideNav = this.byId("sideNavigation");
            if (oSideNav) {
                oSideNav.setSelectedKey("home");
            }
        },

        _resetFlexLayout: function (id) {
            const l = this.byId(id);
            if (l) {
                l.setLayout("OneColumn");
            }
        },

        /* ---------------------------------------------------------- */
        /* Navigation                                                  */
        /* ---------------------------------------------------------- */
        _getNavConfig: function () {
            return {
                home: { page: this.byId("homePage") },
                products: {
                    before: () => {
                        this._resetFlexLayout("productsFlexLayout");
                        const l = this.byId("productList");
                        if (l && l.getBinding("items")) {
                            l.getBinding("items").refresh();
                        }
                    },
                    page: this.byId("productsFlexLayout")
                },
                suppliers: {
                    before: () => {
                        this._resetFlexLayout("suppliersFlexLayout");
                        const l = this.byId("supplierList");
                        if (l && l.getBinding("items")) {
                            l.getBinding("items").refresh();
                        }
                    },
                    page: this.byId("suppliersFlexLayout")
                },
                createProduct: {
                    before: () => {
                        this._refreshSupplierSelect();
                        this._resetProductForm(false);
                    },
                    page: this.byId("createProductPage")
                },
                createSupplier: {
                    before: () => {
                        this._clearSupplierForm(false);
                    },
                    page: this.byId("createSupplierPage")
                },
                settings: { page: this.byId("settingsPage") }
            };
        },

        _navigateConfigKey: function (key) {
            const app = this.byId("mainApp");
            if (!app) { return; }

            const cfg = this._getNavConfig()[key];
            if (!cfg || !cfg.page) { return; }

            if (typeof cfg.before === "function") {
                cfg.before();
            }
            app.to(cfg.page);
        },

        onSideNavSelect: function (oEvent) {
            const item = oEvent.getParameter("item");
            if (!item) { return; }
            const key = item.getKey ? item.getKey() : item.getProperty("key");
            this._navigateConfigKey(key);
        },

        onTilePress: function (oEvent) {
            const id = oEvent.getSource().getId();
            const map = {
                tileProducts: "products",
                tileSuppliers: "suppliers",
                tileCreateProduct: "createProduct",
                tileCreateSupplier: "createSupplier"
            };
            const key = Object.keys(map).find(k => id.includes(k));
            if (key) {
                const resolved = map[key];
                const side = this.byId("sideNavigation");
                if (side) {
                    side.setSelectedKey(resolved);
                }
                this._navigateConfigKey(resolved);
            }
        },

        onToggleSideNav: function () {
            const toolPage = this.byId("toolPage");
            if (toolPage) {
                toolPage.setSideExpanded(!toolPage.getSideExpanded());
            }
        },

        _navigateHome: function (side) {
            if (side) {
                side.setSelectedKey("home");
            }
            this._navigateConfigKey("home");
        },

        /* ---------------------------------------------------------- */
        /* Sorting                                                     */
        /* ---------------------------------------------------------- */
        _performSort: function (opts) {
            if (!opts) { return; }
            const list = this.byId(opts.listId);
            if (!list) { return; }
            const sel = this.byId(opts.selectId);
            if (!sel) { return; }
            const btn = this.byId(opts.buttonId);
            const key = sel.getSelectedKey();

            const current = btn ? (btn.data("sortState") || "none") : "none";
            const next = current === "none" ? "asc" : current === "asc" ? "desc" : "none";
            if (btn) {
                btn.data("sortState", next);
            }

            const binding = list.getBinding("items");
            if (!binding) { return; }

            if (next === "none") {
                binding.sort([]);
                this._updateSortVisualState(btn, "none");
                this._announceSortResult(key, next, opts.isSupplier);
                return;
            }

            const descending = next === "desc";
            const isNumeric = (opts.numericKeys || []).includes(key);

            let sorter = new sap.ui.model.Sorter(key, descending, false);
            if (isNumeric) {
                sorter.fnCompare = function (a, b) {
                    const na = parseFloat(a) || 0;
                    const nb = parseFloat(b) || 0;
                    return na === nb ? 0 : (na < nb ? -1 : 1);
                };
            } else {
                sorter.fnCompare = function (a, b) {
                    if (a == null) { a = ""; }
                    if (b == null) { b = ""; }
                    return a.toString().localeCompare(b.toString(), undefined, { sensitivity: "base" });
                };
            }

            binding.sort([sorter]);
            this._updateSortVisualState(btn, next);
            this._announceSortResult(key, next, opts.isSupplier);
        },

        _updateSortVisualState: function (btn, state) {
            if (!btn) { return; }
            const icon = state === "none"
                ? "sap-icon://sort"
                : state === "asc"
                    ? "sap-icon://sort-ascending"
                    : "sap-icon://sort-descending";
            btn.setIcon(icon);
        },

        _announceSortResult: function (key, state, isSupplier) {
            const keyTextMap = {
                name: this.getText(isSupplier ? "supplier.name" : "product.name"),
                description: this.getText("product.description"),
                address: this.getText("supplier.address"),
                tel: this.getText("supplier.tel"),
                price: this.getText("product.price"),
                stock: this.getText("product.stock")
            };

            const dirTextKey = state === "asc"
                ? "sort.direction.asc"
                : state === "desc"
                    ? "sort.direction.desc"
                    : "sort.direction.none";
            const toastKey = isSupplier ? "toast.sorted.suppliers" : "toast.sorted.products";
            MessageToast.show(this.getText(toastKey, [keyTextMap[key] || key, this.getText(dirTextKey)]));
        },

        /* ---------------------------------------------------------- */
        /* Multi-sheet Export                                          */
        /* ---------------------------------------------------------- */
        onExportAllMultiSheet: function () {
            const oModel = this.getView().getModel();
            if (!oModel) { return; }

            MessageToast.show(this.getText("export.multi.loading"));

            // Fetch both entity sets in parallel
            const prodBinding = oModel.bindList("/Products");
            const suppBinding = oModel.bindList("/Suppliers");

            Promise.all([
                prodBinding.requestContexts(0, 10000),
                suppBinding.requestContexts(0, 10000)
            ])
                .then(results => {
                    const [prodCtxs, suppCtxs] = results;
                    const products = prodCtxs.map(c => c.getObject());
                    const suppliers = suppCtxs.map(c => c.getObject());

                    if (!products.length && !suppliers.length) {
                        MessageToast.show(this.getText("export.multi.empty"));
                        return;
                    }

                    // Lazy load SheetJS if not already present
                    const ensureSheetJS = () => new Promise((resolve, reject) => {
                        if (window.XLSX) {
                            return resolve(window.XLSX);
                        }
                        const script = document.createElement("script");
                        script.src = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js";
                        script.onload = () => resolve(window.XLSX);
                        script.onerror = reject;
                        document.head.appendChild(script);
                    });

                    ensureSheetJS()
                        .then(XLSX => {
                            const wb = XLSX.utils.book_new();

                            const prodSheetData = [["ID", "Name", "Description", "Category", "Price", "Stock", "SupplierID"]];
                            products.forEach(p => {
                                prodSheetData.push([p.ID, p.name, p.description, p.category, p.price, p.stock, p.supplier_ID]);
                            });

                            const suppSheetData = [["ID", "Name", "Description", "Address", "Email", "Tel"]];
                            suppliers.forEach(s => {
                                suppSheetData.push([s.ID, s.name, s.description, s.address, s.email, s.tel]);
                            });

                            const prodSheet = XLSX.utils.aoa_to_sheet(prodSheetData);
                            const suppSheet = XLSX.utils.aoa_to_sheet(suppSheetData);

                            XLSX.utils.book_append_sheet(wb, prodSheet, this.getText("export.multi.products.sheet"));
                            XLSX.utils.book_append_sheet(wb, suppSheet, this.getText("export.multi.suppliers.sheet"));

                            XLSX.writeFile(wb, this.getText("export.multi.filename"));
                            MessageToast.show(this.getText("export.multi.success"));
                        })
                        .catch(() => {
                            MessageToast.show(this.getText("export.multi.error"));
                        });
                })
                .catch(() => MessageToast.show(this.getText("export.multi.error")));
        }
    };
});
