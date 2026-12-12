/**
 * XML DEL COMPROBANTE (UBL 2.1, formato de SUNAT)
 * Arma el XML de una factura (01) o boleta (03) electrónica. El orden de los elementos importa:
 * SUNAT valida el XML contra un esquema y rechaza si algo está fuera de lugar.
 * La firma digital se agrega después (ver firma.js) dentro de <ext:ExtensionContent>.
 */
const numeroALetras = require('./numeroALetras')

const DESFASE_LIMA_MS = 5 * 60 * 60 * 1000

const esc = (v) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
const dinero = (n) => Number(n).toFixed(2)

// Fecha y hora de Lima (UTC-5) de un instante: { fecha: '2026-12-11', hora: '20:15:03' }
function fechaHoraLima(instante) {
  const iso = new Date(new Date(instante).getTime() - DESFASE_LIMA_MS).toISOString()
  return { fecha: iso.slice(0, 10), hora: iso.slice(11, 19) }
}

function lineaXml(l, i, igvPorcentaje) {
  const cant = Number(l.cantidad)
  return `
  <cac:InvoiceLine>
    <cbc:ID>${i + 1}</cbc:ID>
    <cbc:InvoicedQuantity unitCode="NIU">${cant}</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="PEN">${dinero(l.valorVenta)}</cbc:LineExtensionAmount>
    <cac:PricingReference>
      <cac:AlternativeConditionPrice>
        <cbc:PriceAmount currencyID="PEN">${dinero(l.precio)}</cbc:PriceAmount>
        <cbc:PriceTypeCode>01</cbc:PriceTypeCode>
      </cac:AlternativeConditionPrice>
    </cac:PricingReference>
    <cac:TaxTotal>
      <cbc:TaxAmount currencyID="PEN">${dinero(l.igv)}</cbc:TaxAmount>
      <cac:TaxSubtotal>
        <cbc:TaxableAmount currencyID="PEN">${dinero(l.valorVenta)}</cbc:TaxableAmount>
        <cbc:TaxAmount currencyID="PEN">${dinero(l.igv)}</cbc:TaxAmount>
        <cac:TaxCategory>
          <cbc:Percent>${dinero(igvPorcentaje)}</cbc:Percent>
          <cbc:TaxExemptionReasonCode>10</cbc:TaxExemptionReasonCode>
          <cac:TaxScheme>
            <cbc:ID>1000</cbc:ID>
            <cbc:Name>IGV</cbc:Name>
            <cbc:TaxTypeCode>VAT</cbc:TaxTypeCode>
          </cac:TaxScheme>
        </cac:TaxCategory>
      </cac:TaxSubtotal>
    </cac:TaxTotal>
    <cac:Item>
      <cbc:Description>${esc(l.nombre)}</cbc:Description>
      <cac:SellersItemIdentification>
        <cbc:ID>${esc(l.codigo || `P${i + 1}`)}</cbc:ID>
      </cac:SellersItemIdentification>
    </cac:Item>
    <cac:Price>
      <cbc:PriceAmount currencyID="PEN">${l.valorUnitario}</cbc:PriceAmount>
    </cac:Price>
  </cac:InvoiceLine>`
}

/**
 * emisor:  { ruc, razonSocial, nombreComercial, direccion, ubigeo, distrito, provincia, departamento }
 * c:       { tipo: '01'|'03', serie, numero, emitidoEn, cliente: {docTipo, docNumero, nombre, direccion}, montos, igvPorcentaje }
 */
function construirXml(emisor, c) {
  const { fecha, hora } = fechaHoraLima(c.emitidoEn)
  const m = c.montos
  const id = `${c.serie}-${c.numero}`
  const cli = c.cliente

  return `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:ds="http://www.w3.org/2000/09/xmldsig#" xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2">
  <ext:UBLExtensions>
    <ext:UBLExtension>
      <ext:ExtensionContent/>
    </ext:UBLExtension>
  </ext:UBLExtensions>
  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>
  <cbc:CustomizationID>2.0</cbc:CustomizationID>
  <cbc:ID>${esc(id)}</cbc:ID>
  <cbc:IssueDate>${fecha}</cbc:IssueDate>
  <cbc:IssueTime>${hora}</cbc:IssueTime>
  <cbc:InvoiceTypeCode listID="0101">${c.tipo}</cbc:InvoiceTypeCode>
  <cbc:Note languageLocaleID="1000">${esc(numeroALetras(m.total))}</cbc:Note>
  <cbc:DocumentCurrencyCode>PEN</cbc:DocumentCurrencyCode>
  <cac:Signature>
    <cbc:ID>IDSignST</cbc:ID>
    <cac:SignatoryParty>
      <cac:PartyIdentification>
        <cbc:ID>${esc(emisor.ruc)}</cbc:ID>
      </cac:PartyIdentification>
      <cac:PartyName>
        <cbc:Name>${esc(emisor.razonSocial)}</cbc:Name>
      </cac:PartyName>
    </cac:SignatoryParty>
    <cac:DigitalSignatureAttachment>
      <cac:ExternalReference>
        <cbc:URI>#SignatureSP</cbc:URI>
      </cac:ExternalReference>
    </cac:DigitalSignatureAttachment>
  </cac:Signature>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyIdentification>
        <cbc:ID schemeID="6">${esc(emisor.ruc)}</cbc:ID>
      </cac:PartyIdentification>
      <cac:PartyName>
        <cbc:Name>${esc(emisor.nombreComercial || emisor.razonSocial)}</cbc:Name>
      </cac:PartyName>
      <cac:PartyLegalEntity>
        <cbc:RegistrationName>${esc(emisor.razonSocial)}</cbc:RegistrationName>
        <cac:RegistrationAddress>
          <cbc:ID>${esc(emisor.ubigeo)}</cbc:ID>
          <cbc:AddressTypeCode>0000</cbc:AddressTypeCode>
          <cbc:CityName>${esc(emisor.provincia)}</cbc:CityName>
          <cbc:CountrySubentity>${esc(emisor.departamento)}</cbc:CountrySubentity>
          <cbc:District>${esc(emisor.distrito)}</cbc:District>
          <cac:AddressLine>
            <cbc:Line>${esc(emisor.direccion)}</cbc:Line>
          </cac:AddressLine>
          <cac:Country>
            <cbc:IdentificationCode>PE</cbc:IdentificationCode>
          </cac:Country>
        </cac:RegistrationAddress>
      </cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PartyIdentification>
        <cbc:ID schemeID="${esc(cli.docTipo)}">${esc(cli.docNumero)}</cbc:ID>
      </cac:PartyIdentification>
      <cac:PartyLegalEntity>
        <cbc:RegistrationName>${esc(cli.nombre)}</cbc:RegistrationName>${
          cli.direccion
            ? `
        <cac:RegistrationAddress>
          <cac:AddressLine>
            <cbc:Line>${esc(cli.direccion)}</cbc:Line>
          </cac:AddressLine>
          <cac:Country>
            <cbc:IdentificationCode>PE</cbc:IdentificationCode>
          </cac:Country>
        </cac:RegistrationAddress>`
            : ''
        }
      </cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingCustomerParty>
  <cac:PaymentTerms>
    <cbc:ID>FormaPago</cbc:ID>
    <cbc:PaymentMeansID>Contado</cbc:PaymentMeansID>
  </cac:PaymentTerms>
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="PEN">${dinero(m.igv)}</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="PEN">${dinero(m.gravada)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="PEN">${dinero(m.igv)}</cbc:TaxAmount>
      <cac:TaxCategory>
        <cac:TaxScheme>
          <cbc:ID>1000</cbc:ID>
          <cbc:Name>IGV</cbc:Name>
          <cbc:TaxTypeCode>VAT</cbc:TaxTypeCode>
        </cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="PEN">${dinero(m.gravada)}</cbc:LineExtensionAmount>
    <cbc:TaxInclusiveAmount currencyID="PEN">${dinero(m.total)}</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="PEN">${dinero(m.total)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>${m.lineas.map((l, i) => lineaXml(l, i, c.igvPorcentaje)).join('')}
</Invoice>
`
}

module.exports = { construirXml, fechaHoraLima, esc }
