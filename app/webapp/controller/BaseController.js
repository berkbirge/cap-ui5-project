sap.ui.define(["sap/ui/core/mvc/Controller", "sap/ui/core/UIComponent", "sap/ui/core/routing/History", "sap/base/Log"], function (Controller, UIComponent, History, Log) {
	"use strict";

	return Controller.extend("test.controller.BaseController", {
		// getOwnerComponent zaten temel Controller'da mevcut; ekstra override gereksizdi ve kaldırıldı.

		/* =========================================================== */
		/* Shared Utility Sabitleri ve Fonksiyonlar                   */
		/* =========================================================== */
		UUID_REGEX: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,

		_isValidEmail: function (sEmail) {
			if (!sEmail || sEmail.trim() === "") return false;
			const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
			return emailRegex.test(sEmail.trim());
		},

		_isValidPhone: function (sTel) {
			if (!sTel || sTel.trim() === "") return false;
			const cleanPhone = sTel.replace(/[\s\-\(\)\.]/g, "");
			const phonePatterns = {
				turkey: /^\+90[5]\d{9}$/,
				usa: /^\+1[2-9]\d{2}[2-9]\d{6}$/,
				germany: /^\+49[1]\d{10}$/
			};
			return Object.values(phonePatterns).some(p => p.test(cleanPhone));
		},

		/**
		 * Pozitif (0'dan büyük) sayısal değer kontrolü.
		 * Hem string hem number girişleri destekler.
		 * @param {string|number} v
		 * @returns {boolean}
		 */
		_isPositiveNumber: function (v) {
			if (v === null || v === undefined || v === "") return false;
			const n = Number(v);
			return !isNaN(n) && isFinite(n) && n > 0;
		},

		/**
		 * Negatif olmayan (>=0) tam sayı kontrolü.
		 * @param {string|number} v
		 * @returns {boolean}
		 */
		_isNonNegativeInteger: function (v) {
			if (v === null || v === undefined || v === "") return false; // Boş değer zorunlu alanlarda false dönsün
			if (typeof v === "string" && /\s/.test(v)) return false; // İçinde boşluk olan stringleri kabul etme
			const n = Number(v);
			return Number.isInteger(n) && n >= 0;
		},

		_formatPhoneNumber: function (sTel) {
			if (!sTel) return "";
			const sPhone = String(sTel).replace(/[\s\-\(\)\.]/g, "");
			if (sPhone.startsWith("+90") && sPhone.length === 13) {
				return sPhone.replace(/^(\+90)(\d{3})(\d{3})(\d{2})(\d{2})$/, "$1 $2 $3 $4 $5");
			} else if (sPhone.startsWith("+1") && sPhone.length === 12) {
				return sPhone.replace(/^(\+1)(\d{3})(\d{3})(\d{4})$/, "$1 $2 $3 $4");
			} else if (sPhone.startsWith("+49") && sPhone.length === 14) {
				return sPhone.replace(/^(\+49)(\d{3})(\d{4})(\d{4})$/, "$1 $2 $3 $4");
			}
			return sPhone;
		},

		/**
		 * Convenience method to get the components' router instance.
		 * @returns {sap.m.routing.Router} The router instance
		 */
		getRouter: function () {
			return UIComponent.getRouterFor(this);
		},

		/**
		 * Convenience method for getting the i18n resource bundle of the component.
		 * @returns {sap.base.i18n.ResourceBundle} The i18n resource bundle of the component
		 */
		getResourceBundle: function () {
			return this.getOwnerComponent().getModel("i18n").getResourceBundle();
		},

		/**
		 * Safe i18n text getter with logging; returns key itself if missing.
		 * @param {string} sKey i18n key
		 * @param {string[]|string} [aParams] parameters
		 * @returns {string}
		 */
		getText: function (sKey, aParams) {
			if (!sKey) { return ""; }
			let oBundle;
			try {
				oBundle = this.getResourceBundle();
			} catch (e) {
				Log.warning("i18n bundle not yet ready", e);
			}
			if (oBundle) {
				try {
					if (typeof oBundle.hasText === "function" && oBundle.hasText(sKey)) {
						return oBundle.getText(sKey, aParams);
					}
					return oBundle.getText(sKey, aParams);
				} catch (e2) {
					Log.warning(`Error resolving i18n key '${sKey}'`, e2);
				}
			}
			Log.warning(`Missing i18n text for key '${sKey}'`);
			return sKey;
		},

		/**
		 * Convenience method for getting the view model by name in every controller of the application.
		 * @param {string} [sName] The model name
		 * @returns {sap.ui.model.Model} The model instance
		 */
		getModel: function (sName) {
			return this.getView().getModel(sName);
		},

		/**
		 * Convenience method for setting the view model in every controller of the application.
		 * @param {sap.ui.model.Model} oModel The model instance
		 * @param {string} [sName] The model name
		 * @returns {sap.ui.core.mvc.Controller} The current base controller instance
		 */
		setModel: function (oModel, sName) {
			this.getView().setModel(oModel, sName);
			return this;
		},

		/**
		 * Convenience method for triggering the navigation to a specific target.
		 * @public
		 * @param {string} sName Target name
		 * @param {object} [oParameters] Navigation parameters
		 * @param {boolean} [bReplace] Defines if the hash should be replaced (no browser history entry) or set (browser history entry)
		 */
		navTo: function (sName, oParameters, bReplace) {
			this.getRouter().navTo(sName, oParameters, undefined, bReplace);
		},

		/**
		 * Convenience event handler for navigating back.
		 * It there is a history entry we go one step back in the browser history
		 * If not, it will replace the current entry of the browser history with the main route.
		 */
		onNavBack: function () {
			const sPreviousHash = History.getInstance().getPreviousHash();
			if (sPreviousHash !== undefined) {
				window.history.go(-1);
			} else {
				this.getRouter().navTo("main", {}, undefined, true);
			}
		}
	});
});
