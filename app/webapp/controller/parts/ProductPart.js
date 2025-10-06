sap.ui.define([
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/FilterType",
    "sap/ui/model/json/JSONModel"
], function (MessageBox, MessageToast, Filter, FilterOperator, FilterType, JSONModel) {
    "use strict";

    return {
        /* ---------------------------------------------------------- */
        /* Product Create Form                                        */
        /* ---------------------------------------------------------- */
        onFormChange: function (oEvent) {
            const val = oEvent.getParameter("value") || oEvent.getParameter("selectedItem")?.getKey() || "";
            const id = oEvent.getSource().getId();
            const m = this.getView().getModel("createModel");
            const d = m.getData();

            if (id.includes("productName")) { d.Name = val; }
            else if (id.includes("productDescription")) { d.Description = val; }
            else if (id.includes("productCategory")) { d.Category = val; }
            else if (id.includes("productPrice")) { d.Price = val; }
            else if (id.includes("productStock")) { d.Stock = val; }
            else if (id.includes("createSupplier")) {
                const sel = oEvent.getParameter("selectedItem");
                d.supplier_ID = sel ? sel.getKey() : "";
            }

            m.setData(d);
            this._updateProductFormButtons();
        },

        _updateProductFormButtons: function () {
            const m = this.getView().getModel("createModel");
            const ev = this._evaluateProductForm(m.getData());
            const c = this.byId("productCreateClearButton");
            const s = this.byId("productCreateSubmitButton");
            if (c) { c.setVisible(ev.dirty); }
            if (s) { s.setEnabled(ev.valid); }
        },

        onClearForm: function () {
            this._clearProductForm(true);
        },

        _clearProductForm: function (ask = true) {
            if (ask) {
                MessageBox.confirm(this.getText("confirm.clearForm.message"), {
                    title: this.getText("confirm.clearForm.title"),
                    onClose: (a) => { if (a === MessageBox.Action.OK) { this._resetProductForm(true); } }
                });
            } else {
                this._resetProductForm(false);
            }
        },

        _resetProductForm: function (showMsg = true) {
            const m = this.getView().getModel("createModel");
            if (m) {
                m.setData({
                    Name: "",
                    Description: "",
                    Category: "",
                    Price: "",
                    Stock: "",
                    supplier_ID: ""
                });
                this._updateProductFormButtons();
                const sel = this.byId("createSupplier");
                if (sel) { sel.setSelectedKey(""); }
                if (showMsg) { MessageToast.show(this.getText("message.formCleared")); }
            }
        },

        onSubmitForm: function () {
            const m = this.getView().getModel("createModel");
            const d = m.getData();
            const ev = this._evaluateProductForm(d);

            if (!ev.valid) {
                if (!d.Name || !d.Description || !d.Category || !d.Price || !d.Stock || !d.supplier_ID) {
                    MessageBox.warning(this.getText("validation.requiredFields"));
                } else if (!ev.priceValid) {
                    MessageBox.warning(this.getText("validation.price.invalid"));
                } else if (!ev.stockValid) {
                    MessageBox.warning(this.getText("validation.stock.invalid"));
                }
                return;
            }

            const payload = {
                name: d.Name,
                description: d.Description,
                category: d.Category,
                price: parseFloat(d.Price),
                stock: parseInt(d.Stock),
                supplier_ID: d.supplier_ID
            };

            const oModel = this.getView().getModel();
            const listBinding = oModel.bindList("/Products");
            listBinding.create(payload);

            oModel.submitBatch("$auto")
                .then(() => {
                    MessageToast.show(this.getText("message.productCreated"));
                    this._resetProductForm(false);

                    const list = this.byId("productList");
                    if (list && list.getBinding("items")) { list.getBinding("items").refresh(); }

                    const suppPage = this.byId("supplierDetailPage");
                    const suppCtx = suppPage && suppPage.getBindingContext();
                    if (suppCtx) {
                        const currentSuppID = suppCtx.getProperty("ID");
                        if (currentSuppID && currentSuppID === payload.supplier_ID) {
                            this._filterSupplierProducts(currentSuppID);
                        }
                    }

                    const nav = this.byId("sideNavigation");
                    if (nav) { nav.setSelectedKey("products"); }
                    this.byId("mainApp").to(this.byId("productsFlexLayout"));
                })
                .catch(() => MessageBox.error(this.getText("error.createProduct")));
        },

        _evaluateProductForm: function (oData) {
            const dirty = !!(oData.Name || oData.Description || oData.Category || oData.Price || oData.Stock || oData.supplier_ID);
            const priceValid = oData.Price ? this._isPositiveNumber(oData.Price) : true;
            const stockValid = oData.Stock ? this._isNonNegativeInteger(oData.Stock) : true;
            const requiredFilled = !!(oData.Name && oData.Description && oData.Category && oData.Price !== "" && oData.Stock !== "" && oData.supplier_ID);
            return { dirty, priceValid, stockValid, valid: requiredFilled && priceValid && stockValid };
        },

        /* ---------------------------------------------------------- */
        /* Product List & Detail                                      */
        /* ---------------------------------------------------------- */
        onSearch: function (e) {
            const inputVal = (e && (e.getParameter("query") || e.getParameter("newValue"))) || this.byId("searchField").getValue();
            const raw = (inputVal || "").trim();
            const list = this.byId("productList");
            if (!list) { return; }
            const binding = list.getBinding("items");
            if (!binding) { return; }

            if (!raw) {
                binding.filter([], FilterType.Application);
                return;
            }

            let textPortion = raw;
            const rangeFilters = [];
            const rangeRegex = /^(?:\s*(>=|<=|>|<)\s*(\d+(?:\.\d+)?)\s*$)|^(\d+(?:\.\d+)?)\s*[-:]\s*(\d+(?:\.\d+)?)(?:\s*)$/;
            const m = raw.match(rangeRegex);
            if (m) {
                if (m[1] && m[2]) {
                    const op = m[1];
                    const num = parseFloat(m[2]);
                    if (!isNaN(num)) {
                        if (op === ">") { rangeFilters.push(new Filter("price", FilterOperator.GT, num)); }
                        else if (op === ">=") { rangeFilters.push(new Filter("price", FilterOperator.GE, num)); }
                        else if (op === "<") { rangeFilters.push(new Filter("price", FilterOperator.LT, num)); }
                        else if (op === "<=") { rangeFilters.push(new Filter("price", FilterOperator.LE, num)); }
                        textPortion = "";
                    }
                } else if (m[3] && m[4]) {
                    let a = parseFloat(m[3]);
                    let b = parseFloat(m[4]);
                    if (!isNaN(a) && !isNaN(b)) {
                        if (a > b) { const tmp = a; a = b; b = tmp; }
                        rangeFilters.push(new Filter("price", FilterOperator.BT, a, b));
                        textPortion = "";
                    }
                }
            }

            const filters = [];
            if (textPortion) {
                filters.push(new Filter("name", FilterOperator.Contains, textPortion));
                filters.push(new Filter("description", FilterOperator.Contains, textPortion));
                const numEq = parseFloat(textPortion);
                if (!isNaN(numEq)) {
                    filters.push(new Filter("price", FilterOperator.EQ, numEq));
                    const intVal = parseInt(textPortion, 10);
                    if (!isNaN(intVal)) {
                        filters.push(new Filter("stock", FilterOperator.EQ, intVal));
                    }
                }
            }

            let finalFilters = [];
            if (filters.length) { finalFilters.push(new Filter({ filters, and: false })); }
            if (rangeFilters.length) { rangeFilters.forEach(rf => finalFilters.push(rf)); }
            if (!finalFilters.length) {
                finalFilters = [new Filter({
                    filters: [
                        new Filter("name", FilterOperator.Contains, raw),
                        new Filter("description", FilterOperator.Contains, raw)
                    ],
                    and: false
                })];
            }
            binding.filter(finalFilters, FilterType.Application);
        },

        onSort: function () {
            this._performSort({
                listId: "productList",
                selectId: "sortSelect",
                buttonId: "sortButton",
                textKeys: ["name", "description"],
                numericKeys: ["price", "stock"],
                isSupplier: false
            });
        },

        onDeleteProduct: function (e) {
            const ctx = e.getParameter("listItem").getBindingContext();
            const id = ctx.getProperty("ID");
            if (!this.UUID_REGEX.test(id)) {
                MessageBox.error(this.getText("validation.uuid.invalid"), { title: this.getText("confirm.deleteProduct.title") });
                return;
            }
            MessageBox.confirm(this.getText("confirm.deleteProduct.message"), {
                title: this.getText("confirm.deleteProduct.title"),
                onClose: (a) => {
                    if (a === MessageBox.Action.OK) {
                        ctx.delete()
                            .then(() => MessageToast.show(this.getText("message.productDeleted")))
                            .catch(() => MessageBox.error(this.getText("error.deleteProduct")));
                    }
                }
            });
        },

        onProductPress: function (e) {
            const ctx = e.getParameter("listItem").getBindingContext();
            const fcl = this.byId("productsFlexLayout");
            if (fcl) { fcl.setLayout("TwoColumnsBeginExpanded"); }
            const page = this.byId("productDetailPage");
            if (page) {
                // Ensure supplier_ID is selected together with expanded supplier to avoid later drill-down errors
                page.bindElement({
                    path: ctx.getPath(),
                    parameters: {
                        expand: "supplier",
                        $select: "ID,name,description,category,price,stock,supplier_ID"
                    }
                });
            }
            const oModel = this.getView().getModel();
            if (oModel.hasPendingChanges()) {
                try { oModel.resetChanges(); } catch (_) { }
            }
        },

        onCloseDetail: function () {
            const fcl = this.byId("productsFlexLayout");
            if (fcl) { fcl.setLayout("OneColumn"); }
        },

        /* ---------------------------------------------------------- */
        /* Product Edit Dialog                                        */
        /* ---------------------------------------------------------- */
        onOpenProductEditDialog: function () {
            const page = this.byId("productDetailPage");
            const ctx = page && page.getBindingContext();
            if (!ctx) {
                MessageBox.error(this.getText("error.noProductSelected"));
                return;
            }

            if (!this._pProductEditDialog) {
                this._pProductEditDialog = this.loadFragment({ name: "test.view.fragment.ProductEditDialog" })
                    .then(d => {
                        this.getView().addDependent(d);
                        return d;
                    });
            }

            this._pProductEditDialog.then(dlg => {
                const o = ctx.getObject();
                const data = {
                    ID: o.ID,
                    name: o.name,
                    description: o.description,
                    category: o.category,
                    price: o.price,
                    stock: o.stock,
                    // Fallback to navigation path in case supplier_ID was not part of the original $select
                    supplier_ID: o.supplier_ID || (o.supplier && o.supplier.ID) || "",
                    valid: true
                };
                this.getView().setModel(new JSONModel(data), "productEdit");
                // Ensure supplier select reflects the correct supplier even if the list hasn't fully loaded yet.
                const sel = this.byId("productEditSupplierSelect");
                const applySelection = () => {
                    try {
                        if (sel && data.supplier_ID) {
                            sel.setSelectedKey(data.supplier_ID);
                        }
                    } catch (_) { /* noop */ }
                    this._updateProductEditDialogValidity();
                };
                if (sel) {
                    const itemsBinding = sel.getBinding("items");
                    if (itemsBinding) {
                        // Refresh to include any newly created supplier (e.g. just created before product creation)
                        try { itemsBinding.refresh(); } catch (_) { /* ignore */ }
                        // For OData V4 list binding, request a reasonable number of contexts to ensure the supplier exists client-side
                        if (typeof itemsBinding.requestContexts === "function") {
                            itemsBinding.requestContexts(0, 200).then(() => applySelection()).catch(() => applySelection());
                        } else {
                            // Fallback: defer a tick
                            setTimeout(applySelection, 0);
                        }
                    } else {
                        setTimeout(applySelection, 0);
                    }
                } else {
                    setTimeout(applySelection, 0);
                }
                dlg.open();
            });
        },

        onProductEditSupplierChange: function (e) {
            const m = this.getView().getModel("productEdit");
            if (!m) { return; }
            m.setProperty("/supplier_ID", e.getSource().getSelectedKey() || "");
            this._updateProductEditDialogValidity();
        },

        onProductEditPriceChange: function (e) {
            const v = e.getParameter("value");
            const ok = this._isPositiveNumber(v);
            e.getSource().setValueState(ok ? "None" : "Error");
            if (!ok) { e.getSource().setValueStateText(this.getText("validation.price.invalid")); }
            this._updateProductEditDialogValidity();
        },

        onProductEditStockChange: function (e) {
            const v = e.getParameter("value");
            const ok = this._isNonNegativeInteger(v);
            e.getSource().setValueState(ok ? "None" : "Error");
            if (!ok) { e.getSource().setValueStateText(this.getText("validation.stock.invalid")); }
            this._updateProductEditDialogValidity();
        },

        _updateProductEditDialogValidity: function () {
            const m = this.getView().getModel("productEdit");
            if (!m) { return; }
            const d = m.getData();
            const priceOk = this._isPositiveNumber(d.price);
            const stockOk = this._isNonNegativeInteger(d.stock);
            const req = !!(d.name && d.description && d.category && d.price !== "" && d.stock !== "" && d.supplier_ID);
            m.setProperty("/valid", priceOk && stockOk && req);
        },

        onProductEditDialogSave: function () {
            const m = this.getView().getModel("productEdit");
            if (!m) { return; }
            this._updateProductEditDialogValidity();
            if (!m.getProperty("/valid")) {
                MessageBox.warning(this.getText("validation.requiredFields"));
                return;
            }
            const d = m.getData();
            const page = this.byId("productDetailPage");
            const ctx = page && page.getBindingContext();
            if (!ctx) { return; }
            const oldSupplierID = ctx.getProperty("supplier_ID") || (ctx.getProperty("supplier/ID"));
            ["name", "description", "category", "price", "stock", "supplier_ID"].forEach(k => {
                try { ctx.setProperty(k, d[k]); } catch (_) { }
            });
            const oModel = this.getView().getModel();
            oModel.submitBatch("$auto")
                .then(() => {
                    MessageToast.show(this.getText("message.productUpdated"));
                    try { ctx.refresh(); } catch (_) { }
                    try {
                        if (page) {
                            page.bindElement({
                                path: ctx.getPath(),
                                parameters: {
                                    expand: "supplier",
                                    $select: "ID,name,description,category,price,stock,supplier_ID"
                                }
                            });
                        }
                    } catch (_) { }
                    this._closeProductEditDialog();
                    const list = this.byId("productList");
                    if (list && list.getBinding("items")) { list.getBinding("items").refresh(); }
                    const suppPage = this.byId("supplierDetailPage");
                    const suppCtx = suppPage && suppPage.getBindingContext();
                    if (suppCtx) {
                        const currentSuppID = suppCtx.getProperty("ID");
                        if (currentSuppID && (currentSuppID === oldSupplierID || currentSuppID === d.supplier_ID)) {
                            this._filterSupplierProducts(currentSuppID);
                        }
                    }
                })
                .catch(() => MessageBox.error(this.getText("error.updateProduct")));
        },

        onProductEditDialogCancel: function () {
            this._closeProductEditDialog();
        },

        _closeProductEditDialog: function () {
            if (this._pProductEditDialog) {
                this._pProductEditDialog.then(d => d.close());
            }
        }
    };
});
