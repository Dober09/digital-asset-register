const QRname = document.getElementById("tbxName");
const QRsurname = document.getElementById("tbxSurname");
const QRid = document.getElementById("tbxID");
const QRassid = document.getElementById("tbxAssID");
const QRassdesc = document.getElementById("tbxAssDesc");
const QRbtn = document.getElementById("btnQR");
const QRimg = document.getElementById("imgQR");
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

btnQR.addEventListener("click", () => {
    let date = new Date();
    let QRtxt = [QRname.value,'\n', QRsurname.value, '\n', QRid.value, '\n', QRassid.value, '\n', QRassdesc.value,'\n',
        date.getFullYear(), '-', months[date.getMonth()], '-', date.getDate().toString().padStart(2, '0'), '\n', 
        (date.getHours()).toString().padStart(2, '0'), ':', date.getMinutes().toString().padStart(2, '0'), ':', date.getSeconds().toString().padStart(2, '0')].join('');
    QRCode.toDataURL(QRtxt).then(dataQR => {
        QRimg.src = dataQR;
    })

});