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
        /* Supplier Create Form                                       */
        /* ---------------------------------------------------------- */
        onSupplierFormChange: function (oEvent) {
            const val = oEvent.getParameter("value") || "";
            const id = oEvent.getSource().getId();
            const m = this.getView().getModel("supplierCreateModel");
            const d = m.getData();

            if (id.includes("supplierName")) { d.name = val; }
            else if (id.includes("supplierDescription")) { d.description = val; }
            else if (id.includes("supplierAddress")) { d.address = val; }
            else if (id.includes("supplierEmail")) { d.email = val; }
            else if (id.includes("supplierTel")) { d.tel = val; }

            m.setData(d);
            this._updateSupplierFormButtons();
        },

        _updateSupplierFormButtons: function () {
            const m = this.getView().getModel("supplierCreateModel");
            const d = m.getData();
            const ev = this._evaluateSupplierForm(d);
            const c = this.byId("supplierCreateClearButton");
            const s = this.byId("supplierCreateSubmitButton");
            if (c) { c.setVisible(ev.dirty); }
            if (s) { s.setEnabled(ev.valid); }
        },

        _clearSupplierForm: function (showMsg = true) {
            const m = this.getView().getModel("supplierCreateModel");
            m.setData({ name: "", description: "", address: "", email: "", tel: "" });
            this._updateSupplierFormButtons();
            if (showMsg) { MessageToast.show(this.getText("message.formCleared")); }
        },

        onSupplierClearForm: function () {
            MessageBox.confirm(this.getText("confirm.clearForm.message"), {
                title: this.getText("confirm.clearForm.title"),
                onClose: (a) => { if (a === MessageBox.Action.OK) { this._clearSupplierForm(); } }
            });
        },

        onSupplierSubmitForm: function () {
            const m = this.getView().getModel("supplierCreateModel");
            const d = m.getData();
            const ev = this._evaluateSupplierForm(d);
            if (!ev.valid) {
                if (!d.name || !d.description || !d.address || !d.email || !d.tel) {
                    MessageBox.warning(this.getText("validation.requiredFields"));
                } else if (!ev.emailValid) {
                    MessageBox.warning(this.getText("validation.email.invalid"));
                } else if (!ev.phoneValid) {
                    MessageBox.warning(this.getText("validation.phone.invalid"));
                }
                return;
            }

            const payload = {
                name: d.name,
                description: d.description,
                address: d.address,
                email: d.email,
                tel: d.tel
            };
            const oModel = this.getView().getModel();
            const list = oModel.bindList("/Suppliers");
            list.create(payload);
            oModel.submitBatch("$auto")
                .then(() => {
                    this._clearSupplierForm(false);
                    MessageToast.show(this.getText("message.supplierCreated"));
                    const sList = this.byId("supplierList");
                    if (sList && sList.getBinding("items")) { sList.getBinding("items").refresh(); }
                    this._refreshSupplierSelect();
                    const side = this.byId("sideNavigation");
                    if (side) { side.setSelectedKey("suppliers"); }
                    this.byId("mainApp").to(this.byId("suppliersFlexLayout"));
                })
                .catch(() => MessageBox.error(this.getText("error.createSupplier")));
        },

        _evaluateSupplierForm: function (oData) {
            const dirty = !!(oData.name || oData.description || oData.address || oData.email || oData.tel);
            const emailValid = this._isValidEmail(oData.email);
            const phoneValid = this._isValidPhone(oData.tel);
            const requiredFilled = !!(oData.name && oData.description && oData.address && oData.email && oData.tel);
            return { dirty, emailValid, phoneValid, valid: requiredFilled && emailValid && phoneValid };
        },

        /* ---------------------------------------------------------- */
        /* Supplier List & Detail                                     */
        /* ---------------------------------------------------------- */
        onSupplierSearch: function (e) {
            const val = (e.getParameter("query") || e.getParameter("newValue") || "").trim();
            const list = this.byId("supplierList");
            if (!list) { return; }
            const binding = list.getBinding("items");
            if (!binding) { return; }
            if (!val) {
                binding.filter([], FilterType.Application);
                return;
            }
            const filters = [
                new Filter("name", FilterOperator.Contains, val),
                new Filter("address", FilterOperator.Contains, val),
                new Filter("tel", FilterOperator.Contains, val)
            ];
            binding.filter([
                new Filter({ filters, and: false })
            ], FilterType.Application);
        },

        onSupplierSort: function () {
            this._performSort({
                listId: "supplierList",
                selectId: "supplierSortSelect",
                buttonId: "supplierSortButton",
                textKeys: ["name", "address", "tel"],
                numericKeys: [],
                isSupplier: true
            });
        },

        onDeleteSupplier: function (e) {
            const ctx = e.getParameter("listItem").getBindingContext();
            const id = ctx.getProperty("ID");
            if (!this.UUID_REGEX.test(id)) {
                MessageBox.error(this.getText("validation.uuid.invalid"), { title: this.getText("confirm.deleteSupplier.title") });
                return;
            }
            MessageBox.confirm(this.getText("confirm.deleteSupplier.message"), {
                title: this.getText("confirm.deleteSupplier.title"),
                onClose: (a) => {
                    if (a === MessageBox.Action.OK) {
                        ctx.delete()
                            .then(() => MessageToast.show(this.getText("message.supplierDeleted")))
                            .catch(() => MessageBox.error(this.getText("error.deleteSupplier")));
                    }
                }
            });
        },

        onSupplierPress: function (e) {
            const ctx = e.getParameter("listItem").getBindingContext();
            const fcl = this.byId("suppliersFlexLayout");
            if (fcl) { fcl.setLayout("TwoColumnsBeginExpanded"); }
            const page = this.byId("supplierDetailPage");
            if (page) {
                page.bindElement({
                    path: ctx.getPath(),
                    parameters: {
                        $select: "ID,name,description,address,email,tel"
                    }
                });
            }
            this._filterSupplierProducts(ctx.getProperty("ID"));
            const oModel = this.getView().getModel();
            if (oModel.hasPendingChanges()) {
                try { oModel.resetChanges(); } catch (_) { }
            }
        },

        _filterSupplierProducts: function (supplierID) {
            const list = this.byId("supplierProductsList");
            if (!list) { return; }
            const b = list.getBinding("items");
            if (!b) { return; }
            try { b.refresh(); } catch (_) { /* ignore */ }
            // If the association was expanded directly, filter on supplier_ID; navigation path supplier/ID not filterable directly in list binding
            const filterField = "supplier_ID"; // underlying field provided via composition's foreign key name
            b.filter(supplierID ? [new Filter(filterField, FilterOperator.EQ, supplierID)] : []);
        },

        onCloseSupplierDetail: function () {
            const fcl = this.byId("suppliersFlexLayout");
            if (fcl) { fcl.setLayout("OneColumn"); }
        },

        /* ---------------------------------------------------------- */
        /* Supplier Edit Dialog                                       */
        /* ---------------------------------------------------------- */
        onOpenSupplierEditDialog: function () {
            const page = this.byId("supplierDetailPage");
            const ctx = page && page.getBindingContext();
            if (!ctx) {
                MessageBox.error(this.getText("error.noSupplierSelected"));
                return;
            }

            if (!this._pSupplierEditDialog) {
                this._pSupplierEditDialog = this.loadFragment({ name: "test.view.fragment.SupplierEditDialog" })
                    .then(d => {
                        this.getView().addDependent(d);
                        return d;
                    });
            }

            this._pSupplierEditDialog.then(dlg => {
                const o = ctx.getObject();
                const data = {
                    ID: o.ID,
                    name: o.name,
                    description: o.description,
                    address: o.address,
                    email: o.email,
                    tel: o.tel,
                    valid: true
                };
                this.getView().setModel(new JSONModel(data), "supplierEdit");
                dlg.open();
            });
        },

        onSupplierEditEmailChange: function (e) {
            const v = e.getParameter("value");
            const ok = !v || this._isValidEmail(v);
            const m = this.getView().getModel("supplierEdit");
            if (m) { m.setProperty("/email", v); }
            e.getSource().setValueState(ok ? "None" : "Error");
            if (!ok) { e.getSource().setValueStateText(this.getText("validation.email.invalid")); }
            this._updateSupplierEditDialogValidity();
        },

        onSupplierEditTelChange: function (e) {
            const v = e.getParameter("value");
            const ok = !v || this._isValidPhone(v);
            const m = this.getView().getModel("supplierEdit");
            if (m) { m.setProperty("/tel", v); }
            e.getSource().setValueState(ok ? "None" : "Error");
            if (!ok) { e.getSource().setValueStateText(this.getText("validation.phone.invalid")); }
            this._updateSupplierEditDialogValidity();
        },

        _updateSupplierEditDialogValidity: function () {
            const m = this.getView().getModel("supplierEdit");
            if (!m) { return; }
            const d = m.getData();
            const req = !!(d.name && d.description && d.address && d.email && d.tel);
            const emailOk = !!d.email && this._isValidEmail(d.email);
            const telOk = !!d.tel && this._isValidPhone(d.tel);
            m.setProperty("/valid", req && emailOk && telOk);
        },

        onSupplierEditDialogSave: function () {
            const m = this.getView().getModel("supplierEdit");
            if (!m) { return; }
            this._updateSupplierEditDialogValidity();
            if (!m.getProperty("/valid")) {
                MessageBox.warning(this.getText("validation.requiredFields"));
                return;
            }
            const d = m.getData();
            const page = this.byId("supplierDetailPage");
            const ctx = page && page.getBindingContext();
            if (!ctx) { return; }
            ["name", "description", "address", "email", "tel"].forEach(k => {
                try { ctx.setProperty(k, d[k]); } catch (_) { }
            });
            const oModel = this.getView().getModel();
            oModel.submitBatch("$auto")
                .then(() => {
                    MessageToast.show(this.getText("message.supplierUpdated"));
                    this._closeSupplierEditDialog();
                    const list = this.byId("supplierList");
                    if (list && list.getBinding("items")) { list.getBinding("items").refresh(); }
                    try { ctx.refresh(); } catch (_) { }
                })
                .catch(() => MessageBox.error(this.getText("error.updateSupplier")));
        },

        onSupplierEditDialogCancel: function () {
            this._closeSupplierEditDialog();
        },

        _closeSupplierEditDialog: function () {
            if (this._pSupplierEditDialog) {
                this._pSupplierEditDialog.then(d => d.close());
            }
        }
    };
});
