sap.ui.define([
    "./BaseController",
    "./parts/CommonPart",
    "./parts/ProductPart",
    "./parts/SupplierPart"
], function (BaseController, CommonPart, ProductPart, SupplierPart) {
    "use strict";

    const Main = BaseController.extend("test.controller.Main", {
        formatPhoneNumber: function (sTel) { return this._formatPhoneNumber(sTel); },
        onInit: function(){
            this._initializeModels();
            this._initializeFlexibleColumnLayout();
            this._setInitialNavigation();
        },
        onFormNavBack: function () {
            const p = this.getView().getModel("createModel").getData();
            const s = this.getView().getModel("supplierCreateModel").getData();
            const productDirty = !!(p.Name || p.Description || p.Category || p.Price || p.Stock || p.supplier_ID);
            const supplierDirty = !!(s.name || s.description || s.address || s.email || s.tel);
            const side = this.byId("sideNavigation");
            if (productDirty || supplierDirty) {
                sap.m.MessageBox.confirm(this.getText("confirm.unsavedChanges.message"), {
                    title: this.getText("confirm.unsavedChanges.title"),
                    onClose: (a) => { if (a === sap.m.MessageBox.Action.OK) this._navigateHome(side); }
                });
            } else { this._navigateHome(side); }
        },
        _refreshSupplierSelect: function () { const sel = this.byId("createSupplier"); if (sel && sel.getBinding("items")) sel.getBinding("items").refresh(); },
        _clearSupplierPending: function () { const m=this.getView().getModel(); if(m&&m.hasPendingChanges()) { try { m.resetChanges(); } catch(_){} } }
    });

    // Mix parts into prototype
    Object.assign(Main.prototype, CommonPart, ProductPart, SupplierPart);

    return Main;
});
